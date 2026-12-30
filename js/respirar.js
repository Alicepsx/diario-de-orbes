// Respirar: se entra por lo que necesitas y un orbe marca el ritmo. Sin rachas, sin puntajes, sin nada que hacer bien.
import { h, toast } from './util.js';
import { ajustes, ajustar, leer, guardar } from './datos.js';
import { orbe } from './emociones.js';
import { tenir } from './hoy.js';
import { sostenerPantalla } from './compania.js';
import { listaAyuda } from './ayuda.js';
import { sesionGuiada } from './guiada.js';
import { GUIAS, POR_QUE } from './guias.js';
import { EJERCICIOS, NECESIDADES, SIN_AIRE, PAUSA_OPCIONAL } from './ejercicios.js';

const puedeVibrar = 'vibrate' in navigator && matchMedia('(pointer: coarse)').matches; // iPhone y iPad no dejan vibrar desde la web
const vibrar = p => { if (puedeVibrar && ajustes.respSentir) navigator.vibrate(p); };
const quieto = () => ajustes.quieto || matchMedia('(prefers-reduced-motion: reduce)').matches;
const suave = x => (1 - Math.cos(Math.PI * x)) / 2;

// Un solo tono grave que sube al entrar el aire y baja al salir.
function sonido() {
  let ctx = null, osc, vol;
  return {
    encender() {
      if (ctx) return;
      ctx = new AudioContext(); ctx.resume();
      osc = ctx.createOscillator(); vol = ctx.createGain();
      osc.frequency.value = 150; vol.gain.value = 0;
      osc.connect(vol).connect(ctx.destination); osc.start();
    },
    fase(a, seg) {
      if (!ctx) return;
      const t = ctx.currentTime;
      for (const [p, v] of [[osc.frequency, 150 + a * 90], [vol.gain, .025 + a * .06]]) { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + seg); }
    },
    apagar() { ctx?.close(); ctx = null; },
  };
}

export function vistaRespirar(ir, { necesidad, ejercicio, guia } = {}) {
  tenir([]);
  if (guia && GUIAS[guia]) return sesionGuiada(ir, guia);
  if (ejercicio) return sesion(ir, NECESIDADES.find(n => n.id === necesidad), ejercicio);
  const opcion = (titulo, id, valor, clave) => h('label', { class: 'casilla' },
    h('input', { type: 'checkbox', id, checked: valor, onchange: ev => ajustar({ [clave]: ev.target.checked }) }), titulo);
  return h('div', { class: 'pila' },
    h('div', { class: 'escena media' }, orbe([], 'grande vivo respira'),
      h('h1', {}, 'Respirar'),
      h('p', { class: 'dice' }, '¿Qué necesitas ahora? Al tocar, empieza. Puedes parar cuando quieras.')),
    h('details', { class: 'panel' }, h('summary', {}, '¿Por qué un espacio para respirar?'),
      h('div', { class: 'pila' }, POR_QUE.map(t => h('p', {}, t)))),
    NECESIDADES.map(n => h('button', { class: 'necesidad', style: `--c:${n.color}`, onclick: () => ir('respirar', n.guia ? { guia: n.guia } : { necesidad: n.id, ejercicio: n.ejercicios[0] }) },
      h('strong', {}, n.nombre), h('span', {}, n.nota))),
    h('details', { class: 'panel' }, h('summary', {}, '¿Necesitas hablar con alguien? Líneas de ayuda'), listaAyuda()),
    h('section', { class: 'panel' }, h('h2', {}, 'Sin pensar en respirar'),
      h('p', { class: 'nota' }, 'A veces fijarse en el aire incomoda más. Esto también sirve.'),
      SIN_AIRE.map(id => h('button', { onclick: () => ir('respirar', { ejercicio: id }) }, EJERCICIOS[id].nombre))),
    h('details', { class: 'panel' }, h('summary', {}, 'Cómo quiero la guía'),
      h('div', {},
        h('p', { class: 'nota' }, 'El orbe siempre se ve. Puedes sumar:'),
        opcion('Voz que guía para dormir', 'r-voz', ajustes.respVoz, 'respVoz'),
        h('button', { class: 'suave', onclick: () => ir('respirar', { necesidad: 'dormir', ejercicio: 'lento' }) }, 'Dormir solo con el ritmo, sin palabras guiadas'),
        leer('lugar', null) && h('button', { class: 'suave', onclick: ev => { guardar('lugar', null); ev.currentTarget.remove(); toast('La próxima vez eliges un lugar nuevo.'); } }, 'Cambiar mi lugar tranquilo'),
        puedeVibrar && opcion('Sentirlo: vibra al cambiar', 'r-sentir', ajustes.respSentir, 'respSentir'),
        opcion('Escucharlo: un tono suave', 'r-escuchar', ajustes.respEscuchar, 'respEscuchar'),
        opcion('Añadir una pausa corta con el aire dentro', 'r-pausa', ajustes.respPausa, 'respPausa'))),
    h('p', { class: 'nota' }, 'Puedes tener los ojos abiertos. Si te mareas o te incomoda, para y respira como siempre. No es un tratamiento médico.'));
}

function sesion(ir, n, id) {
  const e = EJERCICIOS[id], crisis = n?.id === 'crisis', raiz = document.documentElement;
  const sinMover = quieto(), tono = sonido();
  // La pausa es opcional, y nunca después de una crisis.
  const fases = e.fases.flatMap((f, i) => ajustes.respPausa && !e.sinAire && !crisis && f.a === 1 && e.fases[i + 1] ? [f, { di: 'Pausa', seg: PAUSA_OPCIONAL, a: 1 }] : [f]);

  const bola = orbe([], 'grande'), palabra = h('p', { class: 'palabra' });
  bola.setAttribute('aria-label', 'Orbe que marca el ritmo');
  const escena = h('div', { class: 'ritmo' }, bola);
  const parar = h('button', { class: 'parar', onclick: () => ir('respirar') }, 'Parar');
  const otras = n && !crisis && n.ejercicios.length > 1 && h('button', {
    class: 'suave', onclick: () => ir('respirar', { necesidad: n.id, ejercicio: n.ejercicios[(n.ejercicios.indexOf(id) + 1) % n.ejercicios.length] })
  }, 'Probar otra forma');
  const el = h('div', { class: 'respirando' + (crisis ? ' crisis' : '') },
    h('p', { class: 'nota', role: 'status' }, crisis ? '' : e.nombre), escena, palabra, h('div', { class: 'pie' }, parar, otras));
  raiz.dataset.respira = n?.id || 'libre';

  if (ajustes.respEscuchar) tono.encender();
  sostenerPantalla(true);
  const inicio = performance.now();
  let i = -1, desde = 0, dur = 0, tam = 0, antes = 0, vueltas = 0, cuadro, apagado = false;
  const cambiar = t => {
    i = (i + 1) % fases.length;
    if (!i) vueltas++;
    const f = fases[i], avance = f.fin ? Math.min(1, (t - inicio) / (e.minutos * 60000)) : 0;
    desde = t; antes = tam; dur = (f.seg + (f.fin ? (f.fin - f.seg) * avance : 0)) * 1000;
    // Tras una crisis las palabras solo acompañan las primeras vueltas, salvo con accesibilidad activada.
    palabra.textContent = !crisis || vueltas <= 3 || ajustes.accesible ? f.di : '';
    tono.fase(f.a, dur / 1000);
    if (ajustes.respSentir && f.a !== antes) vibrar(f.a > antes ? [30, 90, 45] : 140);
  };
  const pintar = t => {
    if (t - desde >= dur) cambiar(t);
    tam = antes + (fases[i].a - antes) * suave(Math.min(1, (t - desde) / dur));
    // Con «reducir movimiento» el orbe no se mueve ni crece: solo se aclara y se oscurece.
    if (sinMover) bola.style.opacity = .35 + .65 * tam;
    else if (e.mueve === 'lados') bola.style.transform = `translateX(${(tam - .5) * Math.max(0, escena.clientWidth - bola.offsetWidth * .5)}px) scale(.5)`;
    else bola.style.transform = `scale(${.5 + .5 * tam})`;
    if (n?.apagar) {
      const p = (t - inicio) / (n.apagar * 60000);
      escena.style.opacity = palabra.style.opacity = Math.max(0, 1 - p * .75 - Math.max(0, p - .95) * 5);
      if (p >= 1) { apagado = true; callar(); palabra.textContent = ''; return; } // se apaga solo y deja descansar la pantalla
    }
    cuadro = requestAnimationFrame(pintar);
  };
  const callar = () => { tono.apagar(); vibrar(0); sostenerPantalla(false); };
  // Al salir de la app no quedan sonidos ni vibraciones; al volver sigue donde iba.
  const visible = () => {
    if (apagado) return;
    if (document.hidden) { tono.apagar(); vibrar(0); }
    else { if (ajustes.respEscuchar) tono.encender(); desde = performance.now() - dur; }
  };
  document.addEventListener('visibilitychange', visible);
  cambiar(inicio);
  cuadro = requestAnimationFrame(pintar);

  return {
    el, cerrar() {
      cancelAnimationFrame(cuadro);
      document.removeEventListener('visibilitychange', visible);
      if (!apagado) callar();
      delete raiz.dataset.respira;
    }
  };
}
