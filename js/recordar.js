// Neurorecordatorio: cuentas, citas y lo que no quieres sostener en la cabeza. Solo recuerda; no paga nada.
// Recordatorio: { id, texto, tipo: cuenta|cita|otro, fecha: 'AAAA-MM-DDTHH:mm' (hora local), repite: no|dia|semana|mes|ano, dia, pospuesto }
import { h, toast, avisar, campana, nuevoId, diaLocal, hora } from './util.js';
import { leer, guardar, ajustes } from './datos.js';
import { nativo, Avisos } from './nativo.js';
import { entender, tipoDe, ultimoDia } from './entender.js';
import { pedirAvisos, programar, alCalendario, RECORDATORIOS } from './avisos.js';
import { campoVoz } from './compania.js';
import { cancelarDictado } from './voz.js';
import { tenir } from './hoy.js';

const MIN = 6e4, HORA = 36e5, DIA = 864e5;
const TIPOS = { cuenta: 'Cuenta o pago', cita: 'Cita o reunión', otro: 'Otra cosa' };
const REPITE = { no: 'No se repite', dia: 'Cada día', semana: 'Cada semana', mes: 'Cada mes', ano: 'Cada año' };
// Cuándo aviso, en ms respecto de la fecha. Los positivos son la insistencia amable si nadie marcó «Hecho».
const CUANDO = { cuenta: [-3 * DIA, -DIA, 0, DIA, 3 * DIA], cita: [-DIA, -HORA, 0], otro: [0, HORA, DIA] };
const PROMESA = {
  cuenta: 'Te aviso 3 días antes, el día anterior y el mismo día.',
  cita: 'Te aviso el día anterior, 1 hora antes y al empezar.',
  otro: 'Te aviso a esa hora, y otra vez si no lo marcas.',
};

export const recordatorios = () => leer('recordatorios', []);
// Lo ya marcado como «Hecho»: { hid, texto, vence (cuándo tocaba), en (cuándo se marcó) }. Lo más reciente primero.
const hechos = () => leer('hechos', []);
const local = f => `${diaLocal(f)}T${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`;
const cuando = r => +new Date(r.fecha);

// La siguiente vez que toca, contando desde `f`.
function siguiente(r, f) {
  const d = new Date(f);
  if (r.repite === 'dia') d.setDate(d.getDate() + 1);
  else if (r.repite === 'semana') d.setDate(d.getDate() + 7);
  else {
    const a = d.getFullYear() + (r.repite === 'ano' ? 1 : 0), m = d.getMonth() + (r.repite === 'mes' ? 1 : 0);
    d.setFullYear(a, m, Math.min(r.dia, ultimoDia(a, m))); // el 31 pasa a ser el último día en los meses cortos
  }
  return d;
}

function avisosDe(r) {
  const saltos = r.repite === 'dia' ? [0, HORA] : CUANDO[r.tipo];
  const lista = r.pospuesto
    ? [r.pospuesto, r.pospuesto + (r.tipo === 'cuenta' ? DIA : HORA)].map(en => ({ en, vence: cuando(r) }))
    : saltos.map(s => ({ en: cuando(r) + s, vence: cuando(r) }));
  // Un par de veces más por adelantado, por si pasan semanas sin abrir la app.
  if (r.repite !== 'no') for (let i = 0, f = siguiente(r, cuando(r)); i < (r.repite === 'dia' ? 7 : 2); i++, f = siguiente(r, f)) lista.push(...saltos.map(s => ({ en: +f + s, vence: +f })));
  return lista.map(x => ({ ...x, r }));
}

const diasHasta = (f, desde = Date.now()) => Math.round((new Date(diaLocal(f) + 'T12:00') - new Date(diaLocal(desde) + 'T12:00')) / DIA);
const fechaCorta = f => {
  const n = diasHasta(f), d = new Date(f);
  return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n > 1 && n < 7 ? 'el ' + d.toLocaleDateString('es', { weekday: 'long' })
    : 'el ' + d.toLocaleDateString('es', { day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });
};
// Qué decir de algo que vence en `vence`, visto desde el momento `en`.
function frase(r, vence, en = Date.now()) {
  const n = diasHasta(vence, en), falta = vence - en;
  if (r.tipo === 'cuenta') return n > 1 ? `Vence en ${n} días` : n === 1 ? 'Vence mañana' : n === 0 ? 'Vence hoy' : 'Quedó pendiente. Todavía se puede';
  if (falta < -30 * MIN) return r.tipo === 'cita' ? '¿Ya pasó? Márcalo y lo soltamos' : 'Quedó pendiente. Todavía se puede';
  if (falta <= MIN) return r.tipo === 'cita' ? 'Es ahora' : 'Es momento';
  if (n > 0) return `Es ${n === 1 ? 'mañana' : `en ${n} días`} a las ${hora(vence)}`;
  return falta <= HORA + MIN ? `Es a las ${hora(vence)}. Buen momento para alistarte` : `Es hoy a las ${hora(vence)}`;
}

function guardarTodos(lista) { guardar('recordatorios', lista); reprogramar(true); }
export function reprogramar(limpiar) {
  if (!nativo) return;
  const ya = Date.now();
  programar(RECORDATORIOS, recordatorios().flatMap(avisosDe).filter(a => a.en > ya).sort((a, b) => a.en - b.en).slice(0, 200).map(({ en, vence, r }) => ({
    en, title: 'Neurorecordatorio', body: ajustes.avisosConTexto ? `${r.texto}. ${frase(r, vence, en)}.` : 'Tienes algo anotado. Toca para verlo.', channelId: 'recordatorios', actionTypeId: 'recordatorio', extra: { recordatorio: r.id },
  })), limpiar);
}

const cambiar = (id, f) => guardarTodos(recordatorios().map(r => r.id === id ? f(r) : r).filter(Boolean));
function hecho(id, alTerminar) {
  const antes = recordatorios(), r = antes.find(x => x.id === id);
  if (!r) return;
  let f = null;
  if (r.repite !== 'no') { f = siguiente(r, cuando(r)); while (f <= Date.now()) f = siguiente(r, f); }
  cambiar(id, x => f && { ...x, fecha: local(f), pospuesto: null });
  const hid = nuevoId();
  guardar('hechos', [{ hid, texto: r.texto, vence: r.fecha, en: Date.now() }, ...hechos()].slice(0, 60));
  alTerminar?.();
  toast(f ? `Hecho. Vuelvo a acordarme ${fechaCorta(f)}` : 'Hecho. Una cosa menos en la cabeza', 'Deshacer', () => { guardar('hechos', hechos().filter(x => x.hid !== hid)); guardarTodos(antes); alTerminar?.(); });
}
async function masTarde(id, alTerminar) {
  const r = recordatorios().find(x => x.id === id);
  if (!r) return;
  const noche = new Date(); noche.setHours(20, 0, 0, 0);
  const manana = new Date(); manana.setDate(manana.getDate() + 1); manana.setHours(10, 0, 0, 0);
  const ops = [['En 1 hora', Date.now() + HORA], ...(noche - Date.now() > HORA ? [['Hoy a las 20:00', +noche]] : []), ['Mañana', +manana]];
  const i = await avisar('Sin problema. ¿Cuándo te aviso?', r.texto, ops.map(o => o[0]));
  if (i < 0) return;
  cambiar(id, x => ({ ...x, pospuesto: ops[i][1] }));
  alTerminar?.();
  toast(`Te aviso ${ops[i][0].toLowerCase()}`);
}

// Lo que ya pide atención: cuentas desde 3 días antes; lo demás, desde el mismo día.
const toca = r => !(r.pospuesto > Date.now()) && Date.now() >= (r.tipo === 'cuenta' ? cuando(r) - 3 * DIA : +new Date(diaLocal(r.fecha) + 'T00:00'));
const ordenados = () => recordatorios().sort((a, b) => cuando(a) - cuando(b));

function fila(r, ir, repintar) {
  const activo = toca(r);
  return h('li', { class: 'recordatorio' },
    h('div', {}, h('strong', {}, r.texto), h('p', { class: 'nota' },
      r.pospuesto > Date.now() ? `Te aviso ${fechaCorta(r.pospuesto)} a las ${hora(r.pospuesto)}`
        : activo ? frase(r, cuando(r)) : `${fechaCorta(cuando(r)).replace(/^./, c => c.toUpperCase())}${r.tipo === 'cuenta' ? '' : ` a las ${hora(cuando(r))}`}`,
      r.repite !== 'no' && ` · ${REPITE[r.repite].toLowerCase()}`)),
    h('div', { class: 'fila' },
      h('button', { class: activo ? 'fuerte' : '', 'aria-label': `Hecho: ${r.texto}`, onclick: () => hecho(r.id, repintar) }, 'Hecho'),
      activo && h('button', { 'aria-label': `Más tarde: ${r.texto}`, onclick: () => masTarde(r.id, repintar) }, 'Más tarde'),
      h('button', { class: 'suave', 'aria-label': `Editar: ${r.texto}`, onclick: () => ir('recordar', { editar: r.id }) }, 'Editar')));
}

const diaLargo = f => new Date(f).toLocaleDateString('es', { day: 'numeric', month: 'long', ...(new Date(f).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) });

function listaHechos(repintar) {
  const l = hechos();
  if (!l.length) return '';
  return h('details', { class: 'panel hechos', open: true },
    h('summary', {}, `Hecho (${l.length})`),
    h('ul', { class: 'pasos' }, l.map(x => h('li', { class: 'listo' },
      h('div', {}, h('strong', {}, `✓ ${x.texto}`), h('p', { class: 'nota' }, `Marcado el ${diaLargo(x.en)} · tocaba el ${diaLargo(x.vence)}`))))),
    h('div', {}, h('button', { class: 'suave', onclick: () => {
      guardar('hechos', null);
      repintar();
      toast('Lista vaciada', 'Deshacer', () => { guardar('hechos', l); repintar(); });
    } }, 'Vaciar esta lista')));
}

// Lo que llega desde «Vaciar la cabeza», ya confirmado en pantalla.
export async function anotarVarios(lista) {
  guardarTodos([...recordatorios(), ...lista.map(e => ({ id: nuevoId(), texto: e.texto, tipo: e.tipo, fecha: local(e.fecha), repite: e.repite, dia: e.dia, pospuesto: null }))]);
  if (nativo) { await pedirAvisos(); reprogramar(); }
}

// Tarjeta para «Hoy»: solo lo que toca, y poco.
export function tarjetaHoy(ir) {
  const caja = h('div');
  const pintar = () => {
    const l = ordenados().filter(toca);
    caja.hidden = !l.length;
    caja.replaceChildren(l.length ? h('section', { class: 'panel' }, h('h2', {}, 'Para no olvidar'),
      h('ul', { class: 'pasos' }, l.slice(0, 2).map(r => fila(r, ir, pintar))),
      l.length > 2 ? h('div', {}, h('button', { class: 'suave', onclick: () => ir('recordar') }, `Ver ${l.length - 2} más`)) : '') : '');
  };
  pintar();
  return caja;
}

function pasarAlCalendario(r) {
  const f = new Date(r.fecha);
  const mes = r.dia > 28 ? `BYMONTHDAY=${Array.from({ length: r.dia - 27 }, (_, i) => 28 + i)};BYSETPOS=-1` : `BYMONTHDAY=${r.dia}`;
  const regla = { no: '', dia: 'FREQ=DAILY', semana: 'FREQ=WEEKLY', mes: `FREQ=MONTHLY;${mes}`, ano: 'FREQ=YEARLY' }[r.repite];
  return alCalendario({ texto: r.texto, inicio: f, regla, alarmas: { cuenta: ['-P1D', 'PT0S', '-P3D'], cita: ['-PT1H', '-P1D'], otro: ['PT0S'] }[r.tipo] });
}

// Ficha para confirmar lo entendido o editar. Nada se guarda sin pasar por aquí.
function ficha(ir, r, nuevo) {
  const texto = h('input', { id: 'r-texto', value: r.texto, oninput: () => pintar() });
  const dia = h('input', { id: 'r-dia', type: 'date', value: r.fecha.slice(0, 10), onchange: () => { r.dia = +dia.value.slice(8) || r.dia; pintar(); } });
  const horaC = h('input', { id: 'r-hora', type: 'time', value: r.fecha.slice(11) || '10:00', onchange: () => pintar() });
  const lista = (id, ops, valor, alCambiar) => h('select', { id, onchange: ev => { alCambiar(ev.target.value); pintar(); } }, Object.entries(ops).map(([v, t]) => h('option', { value: v, selected: v === valor }, t)));
  const repite = lista('r-repite', REPITE, r.repite, v => { r.repite = v; });
  const tipo = lista('r-tipo', TIPOS, r.tipo, v => { r.tipo = v; });
  const resumen = h('p', { 'aria-live': 'polite' }), error = h('p', { role: 'alert' });
  const pintar = () => {
    error.textContent = '';
    if (!dia.value) { resumen.textContent = 'Falta el día.'; return; }
    const f = new Date(`${dia.value}T${horaC.value || '10:00'}`);
    resumen.textContent = `${fechaCorta(f).replace(/^./, c => c.toUpperCase())} a las ${hora(f)}${r.repite === 'no' ? '' : `, ${REPITE[r.repite].toLowerCase()}`}. ${r.repite === 'dia' ? 'Te aviso a esa hora, y otra vez si no lo marcas.' : PROMESA[r.tipo]}`;
  };
  const leerFicha = () => {
    const t = texto.value.trim();
    if (!t) { error.textContent = '¿Qué quieres recordar?'; texto.focus(); return null; }
    if (!dia.value) { error.textContent = '¿Qué día? Elige una fecha.'; dia.focus(); return null; }
    let f = new Date(`${dia.value}T${horaC.value || '10:00'}`);
    const cambio = local(f) !== r.fecha;
    if (f <= Date.now() && (nuevo || cambio)) {
      if (r.repite === 'no') { error.textContent = 'Esa fecha ya pasó. ¿La movemos?'; dia.focus(); return null; }
      while (f <= Date.now()) f = siguiente(r, f);
    }
    return { ...r, texto: t, fecha: local(f), pospuesto: cambio ? null : r.pospuesto };
  };
  pintar();
  return h('div', { class: 'panel' },
    h('h2', {}, nuevo ? 'Esto entendí' : 'Editar recordatorio'),
    h('label', { class: 'campo' }, 'Qué', texto),
    h('div', { class: 'dupla' }, h('label', { class: 'campo' }, 'Día', dia), h('label', { class: 'campo' }, 'Hora', horaC)),
    h('div', { class: 'dupla' }, h('label', { class: 'campo' }, 'Se repite', repite), h('label', { class: 'campo' }, 'Es', tipo)),
    resumen, error,
    h('div', { class: 'fila' },
      h('button', {
        class: 'fuerte', onclick: async () => {
          const n = leerFicha();
          if (!n) return;
          guardarTodos([...recordatorios().filter(x => x.id !== n.id), n]);
          ir('recordar');
          toast('Anotado. Ya no tienes que sostenerlo en la cabeza');
          if (nativo) { await pedirAvisos(); reprogramar(); } else if (nuevo && await avisar('¿Te aviso con la app cerrada?', 'Desde la web solo puedo avisarte con la app abierta. Si lo pasas al calendario de tu teléfono, la alarma suena igual.', ['Pasarlo al calendario', 'Ahora no']) === 0) pasarAlCalendario(n);
        }
      }, 'Guardar'),
      h('button', { onclick: () => ir('recordar') }, 'Cancelar'),
      !nuevo && !nativo && h('button', { class: 'suave', onclick: () => { const n = leerFicha(); if (n) pasarAlCalendario(n); } }, 'Al calendario'),
      !nuevo && h('button', { class: 'suave', onclick: () => {
        const antes = recordatorios();
        guardarTodos(antes.filter(x => x.id !== r.id));
        ir('recordar');
        toast('Borrado', 'Deshacer', () => { guardarTodos(antes); ir('recordar'); });
      } }, 'Borrar')));
}

const ATAJOS = ['Luz', 'Agua', 'Gas', 'Gastos comunes', 'Internet', 'Arriendo', 'Cita médica', 'Reunión'];

export function vistaRecordar(ir, { editar } = {}) {
  tenir([]);
  const zona = h('div'), listas = h('div', { class: 'pila' });
  const editado = editar && recordatorios().find(r => r.id === editar);
  if (editado) return { el: h('div', { class: 'pila' }, h('h1', {}, 'Neurorecordatorio'), ficha(ir, { ...editado }, false)) };

  const abrir = (e) => {
    zona.replaceChildren(ficha(ir, { id: nuevoId(), texto: e.texto, tipo: e.tipo, fecha: e.fecha ? local(e.fecha) : '', repite: e.repite, dia: e.dia, pospuesto: null }, true));
    zona.scrollIntoView({ block: 'nearest' });
  };
  const anotar = () => { const t = que.campo.value.trim(); if (t) abrir(entender(t)); else que.campo.focus(); };
  const que = campoVoz({ id: 'que', placeholder: 'La luz, el 15 de cada mes', 'aria-label': 'Qué recordar y cuándo' }, anotar, anotar);
  const pintar = () => {
    const l = ordenados(), ya = l.filter(toca), resto = l.filter(r => !toca(r)), semana = resto.filter(r => cuando(r) < Date.now() + 7 * DIA), luego = resto.filter(r => !semana.includes(r));
    const grupo = (t, x) => x.length ? h('section', { class: 'panel' }, h('h2', {}, t), h('ul', { class: 'pasos' }, x.map(r => fila(r, ir, pintar)))) : '';
    listas.replaceChildren(grupo('Ahora', ya), grupo('Próximos 7 días', semana),
      luego.length ? h('details', { open: !ya.length && !semana.length }, h('summary', {}, `Más adelante (${luego.length})`), h('ul', { class: 'pasos' }, luego.map(r => fila(r, ir, pintar)))) : '',
      l.length ? '' : h('p', { class: 'nota' }, hechos().length ? 'No queda nada pendiente.' : 'Todavía no hay nada anotado. Empieza por la cuenta que más se te olvida.'),
      listaHechos(pintar));
  };
  pintar();
  const el = h('div', { class: 'pila' },
    h('h1', {}, 'Neurorecordatorio'),
    h('p', {}, 'Suéltalo aquí y yo me acuerdo por ti. Dilo como te salga.'),
    que.el,
    h('div', {}, h('button', { class: 'fuerte', onclick: anotar }, 'Anotar')),
    h('div', { class: 'opciones' }, ATAJOS.map(t => h('button', { onclick: () => abrir({ texto: t, tipo: tipoDe(t), fecha: null, repite: tipoDe(t) === 'cuenta' ? 'mes' : 'no', dia: null }) }, t))),
    zona, listas,
    h('p', { class: 'nota' }, 'Solo recuerdo: no pago nada ni necesito datos de tu banco.'));
  return { el, cerrar: cancelarDictado };
}

export function iniciarRecordatorios(ir) {
  if (nativo) {
    Avisos.registerActionTypes({ types: [{ id: 'recordatorio', actions: [{ id: 'hecho', title: 'Hecho' }, { id: 'tarde', title: 'Más tarde' }] }] }).catch(e => console.error(e));
    Avisos.addListener('localNotificationActionPerformed', ({ actionId, notification }) => {
      const id = notification.extra?.recordatorio;
      if (!id) return;
      const volver = () => ir('recordar');
      volver();
      if (actionId === 'hecho') hecho(id, volver); else if (actionId === 'tarde') masTarde(id, volver);
    });
    reprogramar();
    return;
  }
  // En la web el aviso sale mientras la app está abierta.
  let desde = Date.now();
  setInterval(() => {
    const ya = Date.now(), l = recordatorios().flatMap(avisosDe).filter(a => a.en > desde && a.en <= ya);
    desde = ya;
    for (const { r, vence } of l) {
      campana();
      avisar(r.texto, frase(r, vence) + '.', ['Hecho', 'Más tarde']).then(i => { if (i === 0) hecho(r.id); else if (i === 1) masTarde(r.id); });
    }
  }, 15000);
}
