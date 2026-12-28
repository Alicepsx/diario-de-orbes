import { h } from './util.js';

export const EMOCIONES = [
  { id: 'calma', nombre: 'Calma', color: '#4fb3a5' },
  { id: 'alegria', nombre: 'Alegría', color: '#f7c531' },
  { id: 'carino', nombre: 'Cariño', color: '#f27ba5' },
  { id: 'entusiasmo', nombre: 'Entusiasmo', color: '#ff8a3d' },
  { id: 'hiperfoco', nombre: 'Hiperfoco', color: '#7a5cf0' },
  { id: 'tristeza', nombre: 'Tristeza', color: '#3f78c4' },
  { id: 'ansiedad', nombre: 'Ansiedad', color: '#b9cf35' },
  { id: 'miedo', nombre: 'Miedo', color: '#2b2f8f' },
  { id: 'enojo', nombre: 'Enojo', color: '#dc3d2e' },
  { id: 'frustracion', nombre: 'Frustración', color: '#a8512a' },
  { id: 'sobrecarga', nombre: 'Sobrecarga', color: '#c13c8e' },
  { id: 'verguenza', nombre: 'Vergüenza', color: '#dd9787' },
  { id: 'cansancio', nombre: 'Cansancio', color: '#9d8ccf' },
  { id: 'nose', nombre: 'No lo sé', color: '#dcc6fa' },
];
const POR_ID = Object.fromEntries(EMOCIONES.map(e => [e.id, e]));

// Pistas del cuerpo, para cuando cuesta ponerle nombre a lo que se siente.
const PISTAS = [
  ['Pecho apretado', ['ansiedad', 'miedo', 'tristeza']],
  ['Todo suena muy fuerte', ['sobrecarga', 'ansiedad']],
  ['Mandíbula o puños tensos', ['enojo', 'frustracion', 'sobrecarga']],
  ['No puedo parar quieto el cuerpo', ['ansiedad', 'entusiasmo', 'frustracion']],
  ['Cuerpo pesado', ['cansancio', 'tristeza']],
  ['Quiero esconderme', ['verguenza', 'miedo', 'sobrecarga']],
  ['Me olvidé del tiempo', ['hiperfoco', 'entusiasmo']],
  ['Respiro con facilidad', ['calma', 'alegria', 'carino']],
  ['No siento nada', ['nose', 'cansancio', 'sobrecarga']],
];

export const nombres = ids => ids.map(i => POR_ID[i]?.nombre).filter(Boolean).join(' + ');

// La mezcla se hace en OKLab: promediar en RGB ensucia los colores.
const aLineal = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const aGama = v => Math.round(255 * Math.min(1, Math.max(0, v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)));
const partes = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
function aLab(hex) {
  const [r, g, b] = partes(hex).map(aLineal);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b);
  const m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b);
  const s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function aHex([L, a, b]) {
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
    .map(v => aGama(v).toString(16).padStart(2, '0')).join('');
}
export function mezclar(colores) {
  if (!colores.length) return '#c99bf5';
  const labs = colores.map(aLab);
  return aHex([0, 1, 2].map(i => labs.reduce((t, c) => t + c[i], 0) / labs.length));
}
export const colorDe = ids => mezclar(ids.map(i => POR_ID[i]?.color).filter(Boolean));

function fondo(ids) {
  let cs = ids.map(i => POR_ID[i]?.color).filter(Boolean);
  const base = mezclar(cs);
  if (cs.length < 2) cs = [mezclar([base, base, '#ffffff']), base, mezclar([base, base, base, '#000000'])];
  const n = cs.length, radio = n > 5 ? 42 : 58;
  const capas = cs.map((c, i) => {
    const a = i / n * 2 * Math.PI - 2.2, x = 50 + 31 * Math.cos(a), y = 50 + 31 * Math.sin(a);
    return `radial-gradient(circle at ${x.toFixed(1)}% ${y.toFixed(1)}%, ${c} 0%, rgb(${partes(c).join(' ')} / 0) ${radio}%)`;
  });
  return `${capas.join(',')},${base}`;
}

export function orbe(ids, clase = '') {
  const el = h('span', { class: 'orbe ' + clase, role: 'img', 'aria-label': ids.length ? 'Orbe: ' + nombres(ids) : 'Orbe sin emoción' });
  const color = h('i');
  color.style.background = fondo(ids);
  el.append(clase.includes('grande') ? h('b', {}, color) : color);
  return el;
}

// La compañía: un orbe con cara y los colores de la app.
export function companero(clase = '') {
  const el = h('span', { class: 'orbe ' + clase, 'aria-hidden': 'true' });
  const color = h('i');
  color.style.background = 'radial-gradient(circle at 24% 22%, #ff9ad2, rgb(255 154 210 / 0) 55%), radial-gradient(circle at 84% 34%, #4d6bff, rgb(77 107 255 / 0) 52%), radial-gradient(circle at 60% 92%, #a8e63d, rgb(168 230 61 / 0) 44%), #c56bf0';
  el.append(clase.includes('grande') ? h('b', {}, color) : color, h('span', { class: 'cara' }, h('s')));
  return el;
}

// Selector reutilizable. `ids` se modifica en el lugar y se avisa con alCambiar.
export function selector(ids, alCambiar) {
  const lista = h('div', { class: 'emociones', role: 'group', 'aria-label': 'Emociones' });
  const alternar = id => {
    const i = ids.indexOf(id);
    if (i < 0) ids.push(id); else ids.splice(i, 1);
    pintar(); alCambiar();
  };
  const botones = EMOCIONES.map(e => h('button', { type: 'button', style: `--c:${e.color}`, onclick: () => alternar(e.id) }, e.nombre));
  const pintar = () => botones.forEach((b, i) => b.setAttribute('aria-pressed', ids.includes(EMOCIONES[i].id)));
  lista.append(...botones);
  pintar();

  const sugerencia = h('p', { class: 'nota', 'aria-live': 'polite' });
  const pistas = h('details', {},
    h('summary', {}, 'Me cuesta ponerle nombre'),
    h('div', { class: 'pila' },
      h('p', { class: 'nota' }, '¿Qué notas en tu cuerpo ahora mismo?'),
      h('div', { class: 'opciones' }, PISTAS.map(([t, posibles]) => h('button', {
        type: 'button', onclick: () => { sugerencia.textContent = 'Podría ser: ' + posibles.map(i => POR_ID[i].nombre.toLowerCase()).join(', ') + '. Solo tú sabes si encaja.'; }
      }, t))),
      sugerencia));
  return [lista, pistas];
}
