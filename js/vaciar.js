// Vaciar la cabeza: sueltas todo, la app lo separa en trozos y tú decides qué se queda y qué se suelta.
import { h, toast, nuevoId, hora } from './util.js';
import { leer, guardar, guardarEntrada } from './datos.js';
import { dictar, hayDictado, cancelarDictado } from './voz.js';
import { separar } from './herramientas.js';
import { anotarVarios } from './recordar.js';
import { esCrisis, TEXTO_CRISIS } from './ia.js';
import { tenir } from './hoy.js';
import { alertaDialogo } from './alerta.js';

const DESTINOS = [['hacer', 'Hay que hacerlo'], ['diario', 'Guardar en mi diario'], ['soltar', 'Soltar (no se guarda)']];
const cuandoTexto = f => `${f.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(f)}`;

export function vistaVaciar(ir) {
  tenir([]);
  let control = null, trozos = [];
  const campo = h('textarea', { id: 'vaciado', rows: 6, 'aria-label': 'Todo lo que tienes en la cabeza', placeholder: 'Todo junto y sin orden: pendientes, preocupaciones, ideas…', value: leer('vaciado', '') || '', oninput: () => guardar('vaciado', campo.value || null) });
  const ayuda = h('p', { class: 'nota', 'aria-live': 'polite' });
  const lista = h('div', { class: 'pila' });

  const micro = h('button', { class: 'micro', onclick: () => control ? control.parar() : escuchar() }, 'Hablar');
  const estadoMicro = activo => {
    micro.textContent = activo ? 'Parar' : 'Hablar';
    micro.classList.toggle('activo', activo);
    campo.readOnly = activo;
    if (activo) ayuda.textContent = 'Te escucho. Sigo hasta que toques «Parar».';
    else if (ayuda.textContent.startsWith('Te escucho')) ayuda.textContent = '';
  };
  function escuchar() {
    const antes = campo.value ? campo.value.trimEnd() + '\n' : '';
    const poner = t => { if (!t) return; campo.value = antes + t; guardar('vaciado', campo.value); };
    ayuda.textContent = '';
    control = dictar({
      parcial: poner,
      fin: t => { control = null; poner(t); estadoMicro(false); },
      error: m => { control = null; estadoMicro(false); ayuda.textContent = m; },
    });
    estadoMicro(!!control);
  }

  function pintar() {
    lista.replaceChildren(...(trozos.length ? [
      h('h2', {}, 'Ahora decide tú'),
      h('p', { class: 'nota' }, 'Propongo un lugar para cada cosa. Corrige lo que quieras: nada se guarda hasta que toques el botón de abajo.'),
      ...trozos.map((x, i) => h('section', { class: 'panel' },
        h('input', { value: x.texto, 'aria-label': `Cosa ${i + 1}`, oninput: ev => { x.texto = ev.target.value; } }),
        h('select', { 'aria-label': `Qué hago con la cosa ${i + 1}`, onchange: ev => { x.donde = ev.target.value; } },
          [...(x.cuando ? [['fecha', `Recordármelo: ${cuandoTexto(x.cuando.fecha)}`]] : []), ...DESTINOS].map(([v, t]) => h('option', { value: v, selected: v === x.donde }, t))))),
      h('div', { class: 'fila' }, h('button', { class: 'fuerte', onclick: terminar }, 'Guardar lo elegido')),
    ] : []));
  }

  async function ordenar() {
    control?.cancelar(); control = null; estadoMicro(false);
    trozos = separar(campo.value);
    if (!trozos.length) { ayuda.textContent = 'Primero suelta algo: escribe o habla.'; return pintar(); }
    pintar();
    lista.scrollIntoView({ block: 'start' });
    if (esCrisis(campo.value)) alertaDialogo('crisis', TEXTO_CRISIS);
  }

  async function terminar() {
    const de = d => trozos.filter(x => x.donde === d && x.texto.trim());
    const conFecha = de('fecha'), porHacer = de('hacer'), diario = de('diario');
    const bloques = [
      porHacer.length && 'Para hacer:\n' + porHacer.map(x => '- ' + x.texto.trim()).join('\n'),
      diario.length && 'En mi cabeza:\n' + diario.map(x => '- ' + x.texto.trim()).join('\n'),
    ].filter(Boolean);
    if (bloques.length) guardarEntrada({ id: nuevoId(), fecha: new Date().toISOString(), emociones: [], tipo: 'texto', texto: 'Vacié mi cabeza\n\n' + bloques.join('\n\n') });
    if (conFecha.length) await anotarVarios(conFecha.map(x => ({ ...x.cuando, texto: x.texto.trim() })));
    guardar('vaciado', null);
    campo.value = ''; trozos = [];
    lista.replaceChildren(h('section', { class: 'panel' },
      h('h2', {}, 'Listo. Ya no está todo en tu cabeza'),
      h('p', {}, [conFecha.length && `${conFecha.length} en Recordar`, (porHacer.length + diario.length) && `${porHacer.length + diario.length} en tu diario`].filter(Boolean).join(' y ') || 'Lo soltaste todo.'),
      porHacer.length ? h('p', {}, 'Si quieres, empieza solo por una: ', h('strong', {}, porHacer[0].texto.trim())) : '',
      h('div', { class: 'fila' },
        porHacer.length ? h('button', { class: 'fuerte', onclick: () => ir('compania', { modo: 'hacer', tarea: porHacer[0].texto.trim() }) }, 'Hacerla en compañía') : '',
        h('button', { onclick: () => ir('hoy') }, 'Volver a Hoy'))));
    toast('Guardado');
  }

  const el = h('div', { class: 'pila' },
    h('div', { class: 'fila' }, h('button', { class: 'suave', onclick: () => ir('hoy') }, 'Volver')),
    h('h1', {}, 'Vaciar la cabeza'),
    h('p', {}, 'Suelta todo. Después separamos lo que importa de lo que puedes dejar ir.'),
    hayDictado && micro, ayuda, campo,
    h('div', {}, h('button', { class: 'fuerte', onclick: ordenar }, 'Separar')),
    lista);
  return { el, cerrar: cancelarDictado };
}
