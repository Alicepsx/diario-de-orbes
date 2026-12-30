// Comunicar: escribir para que suene, leer lo que dicen y un tablero CAA. Funciona aunque «leer respuestas» esté apagado.
// Los dibujos son los emojis del propio teléfono: no dependen de internet ni de licencias de pictogramas.
import { h, toast, nuevoId } from './util.js';
import { ajustes, ajustar, leer, guardar } from './datos.js';
import { hablar, dictar, hayDictado } from './voz.js';
import { nativo, iphone } from './nativo.js';
import { tenir } from './hoy.js';
import { dilo } from './herramientas.js';

const FRASES = ['Soy una persona sorda. Escríbeme, por favor.', 'Ahora no puedo hablar. Te respondo escribiendo.', '¿Puedes repetirlo más despacio?', 'Necesito un momento.', 'Necesito salir de aquí.', 'Sí', 'No', 'Gracias'];

// Cada palabra: [dibujo, texto, clase]. La clase da el color (p persona, v verbo, d descripción, c cosa, s social, n negación).
const NUCLEO = [['🙋', 'yo', 'p'], ['🫵', 'tú', 'p'], ['🤲', 'quiero', 'v'], ['🙅', 'no quiero', 'n'], ['✅', 'sí', 's'], ['❌', 'no', 'n'],
  ['➕', 'más', 'd'], ['🆘', 'ayuda', 's'], ['✋', 'para', 'n'], ['🚶', 'ir', 'v'], ['👍', 'me gusta', 's'], ['👎', 'no me gusta', 'n']];
const GRUPOS = {
  'Siento': [['😊', 'bien', 'd'], ['😞', 'mal', 'd'], ['😢', 'triste', 'd'], ['😠', 'con rabia', 'd'], ['😰', 'con ansiedad', 'd'], ['😨', 'con miedo', 'd'], ['🥱', 'con sueño', 'd'], ['🤯', 'con sobrecarga', 'd'], ['🤕', 'con dolor', 'd'], ['🤢', 'con náuseas', 'd'], ['😌', 'en calma', 'd'], ['❓', 'no sé', 's']],
  'Necesito': [['🚻', 'baño', 'c'], ['💧', 'agua', 'c'], ['🍽️', 'comer', 'v'], ['🛏️', 'descansar', 'v'], ['🤫', 'silencio', 'c'], ['🌑', 'menos luz', 'c'], ['🎧', 'audífonos', 'c'], ['🧸', 'mi objeto de calma', 'c'], ['💊', 'mi remedio', 'c'], ['⏳', 'tiempo', 'c'], ['🚪', 'salir', 'v'], ['🤗', 'un abrazo', 'c']],
  'Hacer': [['👀', 'ver', 'v'], ['👂', 'escuchar', 'v'], ['🗣️', 'hablar', 'v'], ['✍️', 'escribir', 'v'], ['🎮', 'jugar', 'v'], ['📖', 'leer', 'v'], ['📱', 'el teléfono', 'c'], ['🎵', 'música', 'c'], ['🛁', 'bañarme', 'v'], ['👕', 'cambiarme', 'v'], ['🛒', 'comprar', 'v'], ['🏁', 'terminar', 'v']],
  'Personas y lugares': [['👩', 'mamá', 'p'], ['👨', 'papá', 'p'], ['🧑‍🤝‍🧑', 'mi amistad', 'p'], ['❤️', 'mi pareja', 'p'], ['🧑‍⚕️', 'profesional de salud', 'p'], ['🧑‍🏫', 'docente', 'p'], ['🏠', 'casa', 'c'], ['🏫', 'clases', 'c'], ['💼', 'trabajo', 'c'], ['🏥', 'hospital', 'c'], ['🚌', 'transporte', 'c'], ['🌳', 'afuera', 'c']],
  'Preguntar': [['🤔', '¿qué?', 's'], ['📍', '¿dónde?', 's'], ['🕒', '¿cuándo?', 's'], ['🙍', '¿quién?', 's'], ['💬', '¿por qué?', 's'], ['🔁', 'otra vez', 's'], ['👋', 'hola', 's'], ['🫂', 'por favor', 's'], ['🙏', 'gracias', 's'], ['🖐️', 'adiós', 's'], ['⏸️', 'espera', 'v'], ['🤷', 'no entiendo', 'n']],
};

let grupo = 'Siento';

export function vistaComunicar() {
  tenir([]);
  let control = null;
  const decir = t => { if (t.trim()) hablar(t.trim(), true); };

  const grande = h('dialog', { class: 'enorme', 'aria-label': 'Mensaje en grande' });
  const mostrar = t => {
    if (!t.trim()) return toast('Primero escribe o arma un mensaje.');
    grande.replaceChildren(h('p', {}, t.trim()), h('div', { class: 'fila' },
      h('button', { class: 'fuerte', onclick: () => decir(t) }, 'Decirlo'), h('button', { onclick: () => grande.close() }, 'Cerrar')));
    grande.showModal();
  };

  // ---- Escribir y sonar ----
  function escribir() {
    const campo = h('textarea', { id: 'decir', rows: 3, placeholder: 'Escribe lo que quieres decir', 'aria-label': 'Lo que quieres decir' });
    const propias = h('div', { class: 'pila' });
    const frases = () => leer('frases', []);
    const pintarPropias = () => propias.replaceChildren(...frases().map((f, i) => h('div', { class: 'fila' },
      h('button', { class: 'crece frase', onclick: () => { decir(f); mostrar(f); } }, f),
      h('button', { class: 'suave', 'aria-label': 'Quitar la frase ' + f, onclick: () => { guardar('frases', frases().filter((_, j) => j !== i)); pintarPropias(); } }, 'Quitar'))));
    pintarPropias();

    // Propone tres formas de decirlo. Nada suena hasta que la persona elija y toque «Decirlo».
    const versiones = h('div', { class: 'pila', 'aria-live': 'polite' });
    const proponer = () => {
      if (!campo.value.trim()) return toast('Escribe la idea en pocas palabras. Por ejemplo: no puedo ir.');
      versiones.replaceChildren(h('p', { class: 'nota' }, 'Elige una; después puedes cambiarla. Revisa que diga lo que quieres decir.'),
        ...dilo(campo.value).map(v => h('button', { class: 'frase', onclick: () => { campo.value = v.texto; versiones.replaceChildren(); campo.focus(); } }, h('strong', {}, v.tono + ': '), v.texto)));
    };
    const oido = h('p', { class: 'oido', 'aria-live': 'polite' });
    const escuchar = h('button', {
      onclick: () => {
        if (control) return control.parar();
        const soltar = texto => { control = null; escuchar.textContent = 'Escuchar a la otra persona'; oido.textContent = texto || 'No alcancé a oír nada.'; };
        control = dictar({ parcial: t => { oido.textContent = t; }, fin: soltar, error: (m, t) => { toast(m); soltar(t); } });
        if (control) { escuchar.textContent = 'Dejar de escuchar'; oido.textContent = 'Escuchando…'; }
      }
    }, 'Escuchar a la otra persona');

    return [
      h('section', { class: 'panel' }, campo,
        h('div', { class: 'fila' }, h('button', { class: 'fuerte', onclick: () => decir(campo.value) }, 'Decirlo'),
          h('button', { onclick: () => mostrar(campo.value) }, 'Mostrar en grande'),
          h('button', { class: 'suave', onclick: () => { campo.value = ''; campo.focus(); } }, 'Borrar')),
        h('div', {}, h('button', { onclick: proponer }, 'Dilo por mí')),
        versiones,
        h('div', {}, h('button', {
          class: 'suave', onclick: () => {
            const t = campo.value.trim();
            if (!t) return toast('Escribe la frase que quieres guardar.');
            if (!frases().includes(t)) guardar('frases', [...frases(), t]);
            pintarPropias(); toast('Frase guardada.');
          }
        }, 'Guardar como frase mía'))),
      h('h2', {}, 'Frases rápidas'),
      propias,
      h('div', { class: 'opciones' }, FRASES.map(f => h('button', { class: 'frase', onclick: () => { decir(f); mostrar(f); } }, f))),
      hayDictado && h('section', { class: 'panel' }, h('h2', {}, 'Lo que me dicen'),
        h('p', { class: 'nota' }, 'Acerca el teléfono a quien habla y verás sus palabras escritas. Puede equivocarse.'),
        h('p', { class: 'nota' }, iphone ? 'Avísale antes: el micrófono va a oír su voz. No se guarda.'
          : `Avísale antes: el micrófono va a oír su voz. No se guarda, pero puede enviarse ${nativo ? 'al servicio de dictado del teléfono' : 'al proveedor del navegador'}.`),
        h('div', {}, escuchar), oido),
    ];
  }

  // ---- Tablero CAA ----
  function tablero() {
    const palabras = [];
    const tira = h('div', { class: 'tira', 'aria-live': 'polite' });
    const frase = () => palabras.map(p => p[1]).join(' ');
    const pintarTira = () => tira.replaceChildren(...(palabras.length ? palabras.map(([d, t]) => h('span', {}, h('b', { 'aria-hidden': 'true' }, d), t)) : [h('em', {}, 'Toca palabras para armar tu mensaje')]));
    pintarTira();
    const casillaDe = ([d, t, c]) => h('button', {
      class: 'pic ' + c, onclick: () => { palabras.push([d, t]); pintarTira(); tira.scrollLeft = tira.scrollWidth; if (ajustes.decirPalabra) decir(t); }
    }, h('b', { 'aria-hidden': 'true' }, d), h('span', {}, t));

    const cuerpo = h('div', { class: 'tablero' }), extra = h('div');
    const mias = () => leer('palabras', []);
    const pestanas = [...Object.keys(GRUPOS), 'Mías'].map(g => h('button', { onclick: () => { grupo = g; pintar(); } }, g));
    function pintar() {
      pestanas.forEach(b => b.setAttribute('aria-pressed', String(b.textContent === grupo)));
      const lista = grupo === 'Mías' ? mias().map(p => [p.dibujo || '⭐', p.texto, 'c']) : GRUPOS[grupo];
      cuerpo.replaceChildren(...lista.map(x => casillaDe(x)));
      if (grupo !== 'Mías') return extra.replaceChildren();
      const texto = h('input', { id: 'palabra', placeholder: 'Palabra o nombre', 'aria-label': 'Palabra nueva', maxlength: 40 });
      const dibujo = h('input', { id: 'dibujo', placeholder: 'Emoji (opcional)', 'aria-label': 'Emoji para la palabra', maxlength: 8 });
      extra.replaceChildren(h('form', {
        class: 'panel', onsubmit: ev => {
          ev.preventDefault();
          if (!texto.value.trim()) return;
          guardar('palabras', [...mias(), { id: nuevoId(), texto: texto.value.trim(), dibujo: dibujo.value.trim() }]);
          pintar();
        }
      }, h('h2', {}, 'Añadir palabra'), texto, dibujo, h('div', {}, h('button', { class: 'fuerte' }, 'Añadir')),
        mias().length ? h('ul', { class: 'pasos' }, mias().map(p => h('li', {}, p.texto, h('button', { type: 'button', class: 'suave', 'aria-label': 'Quitar ' + p.texto, onclick: () => { guardar('palabras', mias().filter(x => x.id !== p.id)); pintar(); } }, 'Quitar')))) : ''));
    }
    pintar();
    return [
      h('div', { class: 'mensaje' }, tira, h('div', { class: 'fila' },
        h('button', { class: 'fuerte', onclick: () => decir(frase()) }, 'Decirlo'),
        h('button', { onclick: () => mostrar(frase()) }, 'En grande'),
        h('button', { onclick: () => { palabras.pop(); pintarTira(); } }, 'Quitar'),
        h('button', { class: 'suave', onclick: () => { palabras.length = 0; pintarTira(); } }, 'Vaciar'))),
      h('div', { class: 'tablero', role: 'group', 'aria-label': 'Palabras principales' }, NUCLEO.map(x => casillaDe(x))),
      h('div', { class: 'opciones', role: 'group', 'aria-label': 'Grupos de palabras' }, pestanas),
      cuerpo, extra,
      h('label', { class: 'casilla' }, h('input', { type: 'checkbox', checked: ajustes.decirPalabra, onchange: ev => ajustar({ decirPalabra: ev.target.checked }) }), 'Decir cada palabra al tocarla'),
    ];
  }

  const contenido = h('div', { class: 'pila' });
  const modos = [['escribir', 'Escribir y sonar'], ['tablero', 'Tablero CAA']].map(([id, nombre]) =>
    h('button', { 'data-modo': id, onclick: () => { ajustar({ modoComunicar: id }); pintarModo(); } }, nombre));
  function pintarModo() {
    control?.cancelar(); control = null;
    modos.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.modo === ajustes.modoComunicar)));
    contenido.replaceChildren(...(ajustes.modoComunicar === 'tablero' ? tablero() : escribir()).filter(Boolean));
  }
  pintarModo();
  const el = h('div', { class: 'pila' }, h('h1', {}, 'Comunicar'), h('div', { class: 'opciones seg' }, modos), contenido, grande);
  return { el, cerrar: () => control?.cancelar() };
}
