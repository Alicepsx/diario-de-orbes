import { h, toast, fechaLarga, nuevoId } from './util.js';
import { orbe, companero, selector, nombres, colorDe } from './emociones.js';
import { emocionesDe } from './herramientas.js';
import { leer, guardar, guardarEntrada, borrarEntrada } from './datos.js';
import { dictar } from './voz.js';
import { iphone } from './nativo.js';
import { tarjetaHoy } from './recordar.js';
import { esCrisis, TEXTO_CRISIS } from './ia.js';
import { alertaDialogo } from './alerta.js';

export const tenir = ids => document.documentElement.style.setProperty('--tinte', colorDe(ids));

const vacio = () => ({ id: nuevoId(), fecha: null, emociones: [], tipo: 'texto', texto: '' });
export const borrador = () => leer('borrador', null) || vacio();
export const limpiarBorrador = () => guardar('borrador', null);

export function vistaHoy(ir) {
  const b = borrador();
  const hueco = h('div'), etiqueta = h('p', { class: 'etiqueta', 'aria-live': 'polite' });
  const soloOrbe = h('button', {
    class: 'suave', onclick: () => {
      if (!guardarEntrada({ ...b, fecha: new Date().toISOString() })) return;
      limpiarBorrador();
      toast('Orbe guardado');
      ir('calendario');
    }
  }, 'Guardar solo el orbe');
  const pintar = () => {
    hueco.replaceChildren(orbe(b.emociones, 'grande vivo'));
    etiqueta.textContent = b.emociones.length ? nombres(b.emociones) : 'Elige una o varias: se mezclan';
    soloOrbe.hidden = !b.emociones.length || !!b.texto;
    tenir(b.emociones);
  };
  pintar();
  const instalar = iphone && !matchMedia('(display-mode: standalone)').matches;
  return h('div', { class: 'pila' },
    instalar && h('div', { class: 'panel' },
      h('p', {}, h('strong', {}, 'Instálala antes de escribir.'), ' Toca Compartir y luego «Añadir a pantalla de inicio». La app instalada guarda su propio diario, aparte del de Safari.')),
    h('div', { class: 'escena' },
      h('p', { class: 'nota' }, fechaLarga(new Date())),
      h('h1', {}, '¿Cuál es tu emoción hoy?'),
      hueco, etiqueta),
    selector(b.emociones, () => { guardar('borrador', b); pintar(); }),
    b.texto && h('div', { class: 'panel' },
      h('p', {}, 'Dejaste una entrada a medias. Sigue aquí.'),
      h('div', { class: 'fila' }, h('button', { class: 'fuerte', onclick: () => ir('entrada', { entrada: b }) }, 'Continuar'))),
    h('div', { style: 'text-align:center' }, soloOrbe),
    tarjetaHoy(ir),
    h('button', { class: 'invita', onclick: () => ir('vaciar') }, companero(),
      h('span', {}, h('strong', {}, '¿Cabeza llena?'), 'Vacíala aquí y separamos lo que importa.')),
    h('button', { class: 'invita', onclick: () => ir('compania') }, companero(),
      h('span', {}, h('strong', {}, '¿Te cuesta empezar algo?'), 'Hazlo en compañía con body doubling.')),
    h('div', { class: 'acciones' },
      h('button', { class: 'fuerte', onclick: () => ir('entrada', { entrada: b, micro: true }) }, 'Hablar'),
      h('button', { onclick: () => ir('entrada', { entrada: b }) }, 'Escribir')));
}

// Sirve para entradas nuevas (con borrador automático) y para editar las guardadas.
export function vistaEntrada(ir, { entrada, micro = false, editando = false, aparte = false }) {
  const e = { ...entrada, emociones: [...entrada.emociones] };
  let control = null;
  const recordar = () => { if (!editando && !aparte) guardar('borrador', e); };

  const hueco = h('div');
  const pintarOrbe = () => { hueco.replaceChildren(orbe(e.emociones)); tenir(e.emociones); };
  const texto = h('textarea', {
    id: 'texto', 'aria-label': 'Tu entrada', placeholder: 'Sin orden ni reglas. Lo que salga está bien.', value: e.texto,
    oninput: () => { e.texto = texto.value; recordar(); }
  });
  const ayuda = h('p', { class: 'nota', 'aria-live': 'polite' });
  const boton = h('button', { class: 'micro', onclick: () => control ? control.parar() : grabar() });
  const estadoMicro = activo => {
    boton.textContent = activo ? 'Parar' : (e.texto ? 'Seguir hablando' : 'Hablar');
    if (activo) ayuda.textContent = 'Te escucho. Puedes hacer pausas: sigo hasta que toques «Parar».';
    else if (ayuda.textContent.startsWith('Te escucho.')) ayuda.textContent = '';
    boton.classList.toggle('activo', activo);
    texto.readOnly = activo;
  };
  function grabar() {
    const antes = e.texto ? e.texto.trimEnd() + '\n' : '';
    const poner = t => { if (!t) return; e.texto = texto.value = antes + t; texto.scrollTop = texto.scrollHeight; recordar(); };
    ayuda.textContent = '';
    if (!e.texto) e.tipo = 'voz';
    control = dictar({
      parcial: poner,
      fin: t => { control = null; poner(t); estadoMicro(false); },
      error: m => { control = null; ayuda.textContent = m; estadoMicro(false); },
    });
    estadoMicro(!!control);
  }

  async function terminar() {
    control?.cancelar?.();
    if (!e.texto.trim() && !e.emociones.length) { ayuda.textContent = 'Aún está vacía. Elige una emoción, habla o escribe algo.'; estadoMicro(false); control = null; return; }
    if (!guardarEntrada({ ...e, texto: e.texto.trim(), fecha: e.fecha || new Date().toISOString() })) return;
    if (!editando && !aparte) limpiarBorrador();
    ir('calendario', { dia: e.fecha || new Date().toISOString() });
    toast('Guardado');
    if (!editando && esCrisis(e.texto)) alertaDialogo('crisis', TEXTO_CRISIS);
  }

  // La app solo sugiere por las palabras usadas; quien sabe lo que siente es la persona.
  const sugerencias = h('div', { class: 'pila', 'aria-live': 'polite' });
  const emocionesPanel = h('details');
  const pintarEmociones = () => emocionesPanel.replaceChildren(h('summary', {}, 'Cambiar emociones'), h('div', { class: 'pila' }, selector(e.emociones, () => { pintarOrbe(); recordar(); })));
  pintarEmociones();
  function nombrar() {
    if (esCrisis(e.texto)) return alertaDialogo('crisis', TEXTO_CRISIS);
    const ids = emocionesDe(e.texto).filter(id => !e.emociones.includes(id));
    if (!ids.length) {
      sugerencias.replaceChildren(h('p', { class: 'nota' }, e.texto.trim() ? 'No encontré una pista clara en tus palabras. Abre «Cambiar emociones» y mira «Me cuesta ponerle nombre».' : 'Primero cuéntame algo, hablando o escribiendo.'));
      return;
    }
    sugerencias.replaceChildren(h('p', { class: 'nota' }, 'Por lo que cuentas, podría ser alguna de estas. Toca las que encajen; puede que ninguna.'),
      h('div', { class: 'opciones' }, ids.map(id => h('button', {
        onclick: ev => { e.emociones.push(id); ev.currentTarget.remove(); pintarOrbe(); pintarEmociones(); recordar(); }
      }, nombres([id])))));
  }

  pintarOrbe();
  estadoMicro(false);
  if (micro) queueMicrotask(grabar);
  return h('div', { class: 'pila' },
    h('div', { class: 'fila entre' },
      h('button', { class: 'suave', onclick: () => ir(editando || e.fecha ? 'calendario' : 'hoy', { dia: e.fecha }) }, 'Volver'),
      h('button', { class: 'fuerte', onclick: terminar }, 'Guardar')),
    h('div', { class: 'fila' }, h('div', {}, hueco), h('h1', { class: 'crece' }, e.fecha ? fechaLarga(e.fecha) : 'Cuéntame')),
    boton, ayuda, texto,
    h('div', { class: 'pila' },
      h('div', {}, h('button', { onclick: () => nombrar() }, '¿Qué emoción puede ser?')),
      sugerencias),
    emocionesPanel,
    editando && h('button', {
      class: 'suave', onclick: () => {
        borrarEntrada(e.id);
        ir('calendario', { dia: e.fecha });
        toast('Entrada borrada', 'Deshacer', () => { guardarEntrada(entrada); ir('calendario', { dia: e.fecha }); });
      }
    }, 'Borrar entrada'));
}
