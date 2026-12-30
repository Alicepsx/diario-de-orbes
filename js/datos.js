// Todo se guarda solo en este dispositivo.
// Entrada: { id, fecha, emociones[], tipo: voz|texto|charla|compania, texto, mensajes? }
import { toast } from './util.js';
import { nativo, Diario, Archivos, Compartir } from './nativo.js';
import * as boveda from './boveda.js';
import { entregar } from './util.js';

const almacen = nativo ? Diario : boveda;

// El diario vive cifrado; se abre una vez al arrancar y se trabaja con esta copia.
let memoria = null;
let escritura = Promise.resolve();
try { memoria = (await almacen.leerTodo()).datos; } catch (e) {
  console.error(e);
  document.getElementById('vista').textContent = 'No pude abrir tu diario. No se ha borrado nada. Cierra la app y vuelve a abrirla. En el navegador, revisa que no estés en una ventana privada.';
  await new Promise(() => {}); // no seguimos: escribir encima podría perder entradas
}
export const escrito = () => escritura;

// Si el diario está abierto en dos pestañas, las dos ven lo mismo.
const otras = !nativo && 'BroadcastChannel' in window ? new BroadcastChannel('diario') : null;
if (otras) otras.onmessage = ({ data }) => { if (data.texto == null) delete memoria[data.clave]; else memoria[data.clave] = data.texto; };

export function leer(clave, defecto) {
  try { return JSON.parse(memoria[clave] ?? null) ?? defecto; } catch { return defecto; }
}
export function guardar(clave, valor) {
  const texto = valor == null ? null : JSON.stringify(valor);
  if (texto == null) delete memoria[clave]; else memoria[clave] = texto;
  escritura = almacen.guardar({ clave, valor: texto }).then(() => otras?.postMessage({ clave, texto })).catch(e => {
    console.error(e);
    toast('No se pudo guardar. Haz una copia en Ajustes.');
  });
  return true;
}
export const entradas = () => leer('entradas', []).sort((a, b) => b.fecha.localeCompare(a.fecha));
export function guardarEntrada(e) {
  const todas = entradas().filter(x => x.id !== e.id);
  return guardar('entradas', [...todas, e]);
}
export const borrarEntrada = id => guardar('entradas', entradas().filter(x => x.id !== id));

const AJUSTES = { accesible: false, vozPrecisa: null, respSentir: false, respEscuchar: false, respPausa: false, respVoz: true, modoComunicar: 'escribir', decirPalabra: true, avisosConTexto: false, voz: true, velocidad: 1, quieto: false, tema: 'auto', escala: 1, modelo: null };
export const ajustes = { ...AJUSTES, ...leer('ajustes', {}) };
export function ajustar(cambios) {
  Object.assign(ajustes, cambios);
  guardar('ajustes', ajustes);
  aplicarAjustes();
}
export function aplicarAjustes() {
  const r = document.documentElement;
  r.toggleAttribute('data-quieto', ajustes.quieto);
  for (const a of ['data-accesible', 'data-contraste', 'data-grandes', 'data-destello']) r.toggleAttribute(a, ajustes.accesible);
  r.dataset.tema = ajustes.tema;
  r.style.setProperty('--escala', Math.max(ajustes.escala, ajustes.accesible ? 1.15 : 1));
}

// La copia sin cifrar que se crea para compartir no debe quedarse en la memoria temporal del teléfono.
export async function limpiarCopias() {
  if (!nativo) return;
  try {
    const { files } = await Archivos.readdir({ path: '', directory: 'CACHE' });
    for (const f of files) {
      const nombre = f.name ?? f;
      if (/^diario-\d{4}-\d{2}-\d{2}\.json$/.test(nombre)) await Archivos.deleteFile({ path: nombre, directory: 'CACHE' });
    }
  } catch (e) { console.error(e); }
}
limpiarCopias(); // las de la vez anterior

export async function exportar() {
  const texto = JSON.stringify({ app: 'diario-de-orbes', version: 1, entradas: entradas(), recordatorios: leer('recordatorios', []), hechos: leer('hechos', []), frases: leer('frases', []), palabras: leer('palabras', []), lugar: leer('lugar', null), contacto: leer('contacto', null) }, null, 2);
  const nombre = `diario-${new Date().toISOString().slice(0, 10)}.json`;
  if (nativo) {
    const sitio = { path: nombre, directory: 'CACHE' };
    try {
      await limpiarCopias();
      const { uri } = await Archivos.writeFile({ ...sitio, data: texto, encoding: 'utf8' });
      await Compartir.share({ title: nombre, files: [uri], dialogTitle: 'Guardar copia del diario' });
    } catch (e) {
      if (!/cancel/i.test(e.message)) { console.error(e); toast('No se pudo crear la copia.'); }
    }
    return;
  }
  await entregar(nombre, texto, 'application/json');
}
export function importar(texto) {
  const datos = JSON.parse(texto);
  if (datos.app !== 'diario-de-orbes' || !Array.isArray(datos.entradas)) throw new Error('formato');
  const TIPOS = ['voz', 'texto', 'charla', 'compania'];
  const buenas = datos.entradas
    .filter(e => e && typeof e.id === 'string' && typeof e.texto === 'string' && !isNaN(Date.parse(e.fecha)))
    .map(e => ({
      id: e.id, fecha: new Date(e.fecha).toISOString(), texto: e.texto,
      tipo: TIPOS.includes(e.tipo) ? e.tipo : 'texto',
      emociones: Array.isArray(e.emociones) ? e.emociones.filter(x => typeof x === 'string') : [],
      ...(Array.isArray(e.mensajes) && { mensajes: e.mensajes.filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string') }),
    }));
  const ids = new Set(buenas.map(e => e.id));
  if (!guardar('entradas', [...entradas().filter(e => !ids.has(e.id)), ...buenas])) throw new Error('espacio');
  if (Array.isArray(datos.recordatorios)) {
    const nuevos = datos.recordatorios
      .filter(r => r && typeof r.id === 'string' && typeof r.texto === 'string' && !isNaN(Date.parse(r.fecha)) && ['cuenta', 'cita', 'otro'].includes(r.tipo) && ['no', 'dia', 'semana', 'mes', 'ano'].includes(r.repite))
      .map(r => ({ id: r.id, texto: r.texto, tipo: r.tipo, fecha: r.fecha, repite: r.repite, dia: +r.dia || new Date(r.fecha).getDate(), pospuesto: +r.pospuesto || null }));
    const suyos = new Set(nuevos.map(r => r.id));
    guardar('recordatorios', [...leer('recordatorios', []).filter(r => !suyos.has(r.id)), ...nuevos]);
  }
  if (Array.isArray(datos.hechos)) {
    const nuevos = datos.hechos
      .filter(x => x && typeof x.hid === 'string' && typeof x.texto === 'string' && !isNaN(Date.parse(x.vence)) && Number.isFinite(x.en))
      .map(x => ({ hid: x.hid, texto: x.texto, vence: x.vence, en: x.en }));
    const suyos = new Set(nuevos.map(x => x.hid));
    guardar('hechos', [...leer('hechos', []).filter(x => !suyos.has(x.hid)), ...nuevos].sort((a, b) => b.en - a.en).slice(0, 60));
  }
  if (typeof datos.lugar?.nombre === 'string') guardar('lugar', { nombre: datos.lugar.nombre, descripcion: String(datos.lugar.descripcion || '') });
  const c = datos.contacto;
  if (typeof c?.nombre === 'string' && typeof c.numero === 'string') guardar('contacto', { nombre: c.nombre, numero: c.numero, mensaje: String(c.mensaje || '') });
  if (Array.isArray(datos.frases)) guardar('frases', [...new Set([...leer('frases', []), ...datos.frases.filter(x => typeof x === 'string')])]);
  if (Array.isArray(datos.palabras)) {
    const nuevas = datos.palabras.filter(p => p && typeof p.id === 'string' && typeof p.texto === 'string').map(p => ({ id: p.id, texto: p.texto, dibujo: typeof p.dibujo === 'string' ? p.dibujo : '' }));
    const ids2 = new Set(nuevas.map(p => p.id));
    guardar('palabras', [...leer('palabras', []).filter(p => !ids2.has(p.id)), ...nuevas]);
  }
  return buenas.length;
}
