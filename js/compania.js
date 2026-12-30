// Body doubling: una presencia que acompaña mientras haces algo.
import { h, avisar, campana, nuevoId, toast } from './util.js';
import { pedirAvisos, programar, alCalendario, COMPANIA } from './avisos.js';
import { companero } from './emociones.js';
import { leer, guardar, ajustes } from './datos.js';
import { nativo, Diario } from './nativo.js';
import { dictar, hayDictado, cancelarDictado, hablar } from './voz.js';
import { charla, vistaConversar } from './charla.js';
import { borrador, tenir } from './hoy.js';
import { pasosPara } from './herramientas.js';

const MIN = 60000;
let s = leer('sesion', null), irA = () => {}, refrescar = null, bloqueo = null;
const persistir = () => guardar('sesion', s);
export const olvidarSesion = () => { s = null; persistir(); };
const siguiente = () => s.pasos.find(p => !p.hecho)?.t;
const enfoque = () => siguiente() || s.tarea;
const azar = l => l[Math.floor(Math.random() * l.length)];

const PRESENCIA = [
  () => `Aquí sigo contigo. Vamos con «${enfoque()}».`,
  () => `¿Cómo vas? Si te fuiste a otra cosa, no pasa nada. Volvemos a «${enfoque()}».`,
  () => 'Buen momento para un sorbo de agua y soltar los hombros. Luego seguimos.',
  () => `Sigo a tu lado. ¿Qué es lo más pequeño que puedes hacer ahora en «${enfoque()}»?`,
];

const formato = ms => {
  const t = Math.max(0, Math.ceil(ms / 1000)), hh = Math.floor(t / 3600);
  return `${hh ? hh + ':' + String(Math.floor(t % 3600 / 60)).padStart(2, '0') : Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
// Todo se calcula con la hora real, así que no se desfasa si la pantalla se apaga.
const ahora = () => s.pausa || Date.now();
const transcurrido = () => ahora() - s.inicio;
const queda = () => s.min ? s.inicio + s.min * MIN - ahora() : null;
const reloj = () => s.min ? formato(queda()) : formato(transcurrido());

// Con la app en segundo plano el reloj se detiene: antes de salir dejamos los avisos en manos del teléfono.
function traspasarAvisos() {
  if (!nativo) return;
  const lista = [];
  const poner = (en, title, body) => { if (en > Date.now()) lista.push({ en, title, body, channelId: 'compania' }); };
  if (document.visibilityState === 'hidden' && s && !s.pausa) {
    const final = s.min && !s.avisado ? s.inicio + s.min * MIN : 0;
    const conTexto = ajustes.avisosConTexto; // si no, lo escrito no sale en la pantalla bloqueada
    s.recordar.forEach(a => { if (a.en) poner(a.en, 'No olvides', conTexto ? a.t : 'Tienes algo anotado. Toca para verlo.'); });
    if (final) poner(final, 'Se cumplió el tiempo', 'Lo que hayas hecho cuenta. ¿Cerramos o seguimos un poco?');
    if (s.estilo !== 'silencio' && !s.avisado) {
      for (let i = 0, en = s.check; i < 12 && (!final || en < final); i++, en += s.cada * MIN) poner(en, 'Aquí sigo contigo', conTexto ? `Vamos con «${enfoque()}».` : 'Sigamos con lo que estabas haciendo.');
    }
  }
  programar(COMPANIA, lista, !lista.length);
}
document.addEventListener('visibilitychange', traspasarAvisos);

// Respirar también pide dejar la pantalla encendida.
let sostenida = false;
export function sostenerPantalla(v) {
  sostenida = v;
  if (!nativo && !v && !s) bloqueo?.release(); else mantenerPantalla();
}
async function mantenerPantalla() {
  const activa = !!s || sostenida;
  if (nativo) { Diario.pantalla({ activa }); return; }
  try { if (activa && !bloqueo && document.visibilityState === 'visible') { bloqueo = await navigator.wakeLock?.request('screen'); bloqueo?.addEventListener('release', () => { bloqueo = null; }); } } catch { /* opcional */ }
}
document.addEventListener('visibilitychange', mantenerPantalla);

const decir = t => { campana(); return hablar(t); };

function tic() {
  const mini = document.getElementById('sesion-mini');
  mini.hidden = !s || !!refrescar;
  if (!s) return;
  mini.textContent = `${reloj()} · ${s.tarea}`;
  refrescar?.();
  if (s.pausa) return;

  const t = Date.now();
  for (const a of s.recordar.filter(a => a.en && a.en <= t)) {
    a.en = null; persistir();
    decir('No olvides: ' + a.t);
    const actual = s;
    avisar('No olvides', a.t, ['Hecho', 'En 5 minutos']).then(i => {
      if (s !== actual) return;
      if (i === 0) s.recordar = s.recordar.filter(x => x !== a); else a.en = Date.now() + 5 * MIN;
      persistir(); refrescar?.(true);
    });
  }
  if (s.min && queda() <= 0 && !s.avisado) {
    s.avisado = true; persistir();
    decir('Se cumplió el tiempo.');
    const actual = s;
    avisar('Se cumplió el tiempo', 'Lo que hayas hecho cuenta. ¿Cerramos o seguimos un poco?', ['Cerrar', '10 minutos más']).then(i => {
      if (s !== actual) return;
      if (i === 0) return terminar();
      s.min = Math.ceil((Date.now() - s.inicio) / MIN) + 10; s.avisado = false; s.check = Date.now() + s.cada * MIN; persistir();
    });
  } else if (s.estilo !== 'silencio' && t >= s.check && !s.avisado) {
    s.check = t + s.cada * MIN;
    s.frase = azar(PRESENCIA)(); persistir();
    if (!s.conversando) decir(s.frase); // no interrumpe una charla abierta
    refrescar?.();
  }
}

export function iniciarCompania(ir) {
  irA = ir;
  document.getElementById('sesion-mini').onclick = () => ir('compania');
  setInterval(tic, 1000);
  tic(); mantenerPantalla();
}

function terminar() {
  const hechos = s.pasos.filter(p => p.hecho).map(p => '- ' + p.t);
  const bloques = [
    `Hice con compañía: ${s.tarea} (${Math.max(1, Math.round(transcurrido() / MIN))} min)`,
    hechos.length && 'Pasos hechos:\n' + hechos.join('\n'),
    s.ideas.length && 'Ideas que aparté:\n' + s.ideas.map(i => '- ' + i).join('\n'),
    s.recordar.length && 'Para no olvidar:\n' + s.recordar.map(a => '- ' + a.t).join('\n'),
  ].filter(Boolean);
  const entrada = {
    id: nuevoId(), fecha: null, emociones: [], tipo: 'compania', texto: bloques.join('\n\n'),
    ...(s.mensajes.length && { mensajes: s.mensajes }),
  };
  s = null; persistir();
  document.getElementById('sesion-mini').hidden = true;
  if (nativo) mantenerPantalla(); else bloqueo?.release();
  irA('entrada', { entrada, aparte: true });
  toast('Buen cierre. ¿Cómo te quedas? Puedes ponerle emociones.');
  hablar('Terminamos. Gracias por dejarme acompañarte.');
}

const elegir = (opciones, valor, alElegir) => {
  const botones = opciones.map(([v, t]) => h('button', {
    'aria-pressed': String(v === valor),
    onclick: ev => { botones.forEach(b => b.setAttribute('aria-pressed', String(b === ev.currentTarget))); alElegir(v); }
  }, t));
  return h('div', { class: 'opciones' }, botones);
};

// Campo de texto con botón de voz.
export function campoVoz(props, alEnter, alDictar) {
  const campo = h('input', { ...props, onkeydown: ev => { if (ev.key === 'Enter' && alEnter) { ev.preventDefault(); alEnter(); } } });
  let control = null;
  const b = h('button', {
    onclick: () => {
      if (control) return control.parar();
      const fin = () => { control = null; b.textContent = 'Voz'; };
      control = dictar({ silencio: 1800, parcial: t => { campo.value = t; }, fin: t => { fin(); if (t) alDictar?.(); }, error: m => { fin(); toast(m); } });
      if (control) b.textContent = 'Parar';
    }
  }, 'Voz');
  return { campo, el: h('div', { class: 'fila', style: 'flex-wrap:nowrap' }, campo, hayDictado && b) };
}

// Las dos formas de estar acompañado: mientras haces algo, o conversando.
let modo = 'hacer';
const modos = ir => h('div', { class: 'opciones seg modos extra', role: 'group', 'aria-label': 'Qué quieres hacer' },
  [['hacer', 'Hacer algo'], ['conversar', 'Conversar']].map(([v, t]) => h('button', { 'aria-pressed': String(v === modo), onclick: () => ir('compania', { modo: v }) }, t)));

function preparar(ir, inicial = '') {
  tenir(borrador().emociones);
  const o = { min: 25, estilo: 'suave', cada: 5 };
  const pasos = [];
  const tarea = campoVoz({ id: 'tarea', placeholder: 'Por ejemplo: doblar la ropa', value: inicial });
  const ayuda = h('p', { class: 'nota', role: 'alert' });
  const lista = h('ul', { class: 'pasos' });
  const pintar = () => lista.replaceChildren(...pasos.map((p, i) => h('li', {}, p, h('span', {},
    h('button', { class: 'suave', 'aria-label': 'Cambiar ' + p, onclick: () => { paso.campo.value = p; pasos.splice(i, 1); pintar(); paso.campo.focus(); } }, 'Cambiar'),
    h('button', { class: 'suave', 'aria-label': 'Quitar ' + p, onclick: () => { pasos.splice(i, 1); pintar(); } }, 'Quitar')))));
  const notaPasos = h('p', { class: 'nota', 'aria-live': 'polite' });
  const proponer = () => {
    const t = tarea.campo.value.trim();
    if (!t) { notaPasos.textContent = 'Primero dime qué vas a hacer, arriba.'; tarea.campo.focus(); return; }
    const r = pasosPara(t);
    pasos.splice(0, pasos.length, ...r.pasos);
    notaPasos.textContent = r.conocida ? 'Cambia o quita lo que no te sirva.' : 'No conozco esa tarea: te dejo pasos generales para que los cambies.';
    pintar();
  };
  const agregar = () => { const t = paso.campo.value.trim(); if (t) { pasos.push(t); paso.campo.value = ''; pintar(); } };
  const paso = campoVoz({ id: 'paso', placeholder: 'Un paso muy pequeño', 'aria-label': 'Nuevo paso' }, agregar);
  const cada = h('label', { class: 'campo' }, 'Pasar a verte cada',
    h('select', { id: 'cada', onchange: ev => { o.cada = +ev.target.value; } }, [3, 5, 10, 15].map(n => h('option', { value: n, selected: n === 5 }, `${n} minutos`))));
  return h('div', { class: 'pila' },
    h('div', { class: 'escena media' }, modos(ir), companero('grande vivo respira'),
      h('h1', {}, 'Body doubling'),
      h('p', { class: 'dice' }, 'Hacer algo con alguien al lado. Tú haces lo tuyo y yo me quedo contigo.')),
    h('details', { class: 'panel' }, h('summary', {}, '¿Qué es y a quién ayuda?'),
      h('div', { class: 'pila' },
        h('p', {}, 'Es una técnica que usan muchas personas con TDAH y personas autistas: tener una presencia cerca mientras haces una tarea. No tiene que ayudarte ni vigilarte. Solo está.'),
        h('p', {}, 'A muchas les facilita empezar, no perder el hilo y volver cuando se distraen. Sirve para limpiar, estudiar, contestar correos, bañarte o cualquier cosa que se te atasque.'),
        h('p', {}, 'Aquí la compañía es la app: cuida el tiempo, recuerda lo que no quieres olvidar y conversa si te sirve. También puedes hacerlo con una amistad, en persona o por videollamada.'),
        h('p', { class: 'nota' }, 'Se apoya sobre todo en la experiencia de la comunidad; todavía hay poca investigación. No es un tratamiento, y si no te funciona, no es tu culpa.'))),
    h('label', { class: 'campo', for: 'tarea' }, '¿Qué vas a hacer?'), tarea.el,
    h('details', {}, h('summary', {}, 'Dividirlo en pasos pequeños'),
      h('div', { class: 'pila' }, h('div', {}, h('button', { class: 'fuerte', onclick: proponer }, 'Proponerme pasos')), notaPasos, lista, paso.el, h('div', {}, h('button', { onclick: agregar }, 'Añadir paso')))),
    h('h2', {}, '¿Cuánto tiempo?'),
    elegir([[5, '5 min'], [15, '15 min'], [25, '25 min'], [45, '45 min'], [0, 'Sin límite']], o.min, v => { o.min = v; }),
    h('h2', {}, '¿Cómo te acompaño?'),
    elegir([['silencio', 'En silencio'], ['suave', 'Paso a verte'], ['charla', 'Conversando']], o.estilo, v => { o.estilo = v; cada.hidden = v === 'silencio'; }),
    cada, ayuda,
    h('button', {
      class: 'fuerte micro', onclick: () => {
        const t = tarea.campo.value.trim();
        if (!t) { ayuda.textContent = 'Dime qué vas a hacer. Con dos palabras basta.'; tarea.campo.focus(); return; }
        agregar();
        const ya = Date.now();
        s = {
          tarea: t, pasos: pasos.map(p => ({ t: p, hecho: false })), min: o.min, estilo: o.estilo, cada: o.cada, inicio: ya, check: ya + o.cada * MIN,
          pausa: 0, recordar: [], ideas: [], mensajes: [], conversando: o.estilo === 'charla', frase: `Empezamos: ${pasos[0] || t}. Estoy aquí.`
        };
        persistir(); mantenerPantalla(); pedirAvisos();
        ir('compania');
        decir(s.frase);
      }
    }, 'Empezar'));
}

function enSesion() {
  tenir([]);
  const bola = companero('grande vivo respira');
  const aro = h('div', { class: 'aro' }), tiempo = h('p', { class: 'reloj' }), frase = h('p', { class: 'dice', 'aria-live': 'polite' });
  const listaPasos = h('ul', { class: 'pasos' }), listaRecordar = h('ul', { class: 'pasos' }), listaIdeas = h('ul', { class: 'pasos' });
  const pausaB = h('button', {
    onclick: () => {
      if (s.pausa) { // correr todo lo que duró la pausa
        const d = Date.now() - s.pausa;
        s.inicio += d; s.check += d; s.recordar.forEach(a => { if (a.en) a.en += d; }); s.pausa = 0;
      } else s.pausa = Date.now();
      persistir(); pintar();
    }
  });

  const pintar = listas => {
    if (!s) return;
    tiempo.textContent = s.min ? `Quedan ${reloj()}` : `Llevamos ${reloj()}`;
    aro.style.setProperty('--queda', s.min ? Math.max(0, Math.min(1, queda() / (s.min * MIN))) : 1);
    if (frase.textContent !== s.frase) frase.textContent = s.frase;
    bola.classList.toggle('duerme', !!s.pausa);
    pausaB.textContent = s.pausa ? 'Reanudar' : 'Pausar';
    if (!listas) return;
    listaPasos.replaceChildren(...s.pasos.map(p => h('li', {}, h('label', { class: 'casilla' + (p.hecho ? ' hecho' : '') },
      h('input', { type: 'checkbox', checked: p.hecho, onchange: ev => {
        p.hecho = ev.target.checked;
        s.frase = !p.hecho ? `Volvemos a «${p.t}».` : siguiente() ? `Hecho. Ahora: ${siguiente()}.` : 'Todos los pasos están hechos.';
        persistir(); pintar(true);
        if (p.hecho) hablar(s.frase);
      } }), p.t))));
    listaRecordar.replaceChildren(...s.recordar.map(a => h('li', {},
      h('span', {}, a.t, h('span', { class: 'nota' }, a.en ? ` · en ${Math.max(1, Math.ceil((a.en - ahora()) / MIN))} min` : ' · al cerrar')),
      !nativo && a.en && h('button', { class: 'suave', onclick: () => alCalendario({ texto: a.t, inicio: a.en }) }, 'Al calendario'),
      h('button', { class: 'suave', onclick: () => { s.recordar = s.recordar.filter(x => x !== a); persistir(); pintar(true); } }, 'Quitar'))));
    listaIdeas.replaceChildren(...s.ideas.map(i => h('li', {}, i)));
  };

  const cuando = h('select', { id: 'cuando', 'aria-label': 'Cuándo recordarlo' }, [[1, 'En 1 minuto'], [5, 'En 5 minutos'], [10, 'En 10 minutos'], [20, 'En 20 minutos'], [45, 'En 45 minutos'], [0, 'Al cerrar la sesión']].map(([v, t]) => h('option', { value: v, selected: v === 10 }, t)));
  const agregarR = () => {
    const t = rec.campo.value.trim(); if (!t) return;
    s.recordar.push({ t, en: +cuando.value ? ahora() + cuando.value * MIN : null });
    rec.campo.value = ''; persistir(); pintar(true); toast('Yo lo recuerdo por ti');
  };
  const rec = campoVoz({ id: 'recordar', placeholder: 'Apagar la estufa', 'aria-label': 'Qué no olvidar' }, agregarR);
  const agregarI = () => {
    const t = idea.campo.value.trim(); if (!t) return;
    s.ideas.push(t); idea.campo.value = ''; s.frase = `Apartado. Volvemos a «${enfoque()}».`; persistir(); pintar(true);
  };
  const idea = campoVoz({ id: 'idea', placeholder: 'Eso que se te acaba de ocurrir', 'aria-label': 'Idea para después' }, agregarI);

  const botones = h('div', { class: 'fila', style: 'justify-content:center' },
    h('button', { class: 'fuerte', onclick: () => { s.frase = `No pasa nada. Estabas con «${enfoque()}». Haz solo el primer movimiento.`; persistir(); pintar(); hablar(s.frase); } }, 'Me perdí'),
    pausaB,
    h('button', { onclick: terminar }, 'Terminar'));

  const c = charla({
    abrir: irA,
    mensajes: s.mensajes, saludo: 'Podemos hablar mientras avanzas. ¿Por dónde empiezas?',
    contexto: () => s ? { tarea: s.tarea, pasos: s.pasos.length ? 'Pasos: ' + s.pasos.map(p => `${p.t} (${p.hecho ? 'hecho' : 'pendiente'})`).join('; ') + '.' : '' } : {},
    alCambiar: () => { if (s) persistir(); },
  });

  refrescar = pintar;
  document.getElementById('sesion-mini').hidden = true;
  pintar(true);
  const el = h('div', { class: 'pila' },
    h('div', { class: 'escena sesion' },
      h('p', { class: 'nota' }, 'Body doubling: aquí contigo'),
      h('div', { class: 'tiempo' }, aro, bola),
      tiempo, h('h1', {}, s.tarea), frase),
    botones,
    s.pasos.length ? listaPasos : '',
    h('details', {}, h('summary', {}, 'No olvidar'),
      h('div', { class: 'pila' }, !nativo && h('p', { class: 'nota' }, 'Aviso mientras la app está abierta. Si vas a salir, usa «Al calendario».'), listaRecordar, rec.el, cuando, h('div', {}, h('button', { onclick: agregarR }, 'Recuérdamelo')))),
    h('details', {}, h('summary', {}, 'Apartar una idea para después'),
      h('div', { class: 'pila' }, listaIdeas, idea.el, h('div', {}, h('button', { onclick: agregarI }, 'Apartar')))),
    h('details', { open: s.conversando, ontoggle: ev => { if (s) { s.conversando = ev.target.open; persistir(); } } }, h('summary', {}, 'Conversar mientras lo haces'), c.el));
  return { el, cerrar() { refrescar = null; c.cerrar(); } };
}

export function vistaCompania(ir, datos = {}) {
  if (datos.entrada || datos.nueva) modo = 'conversar';
  else if (datos.modo) modo = datos.modo;
  // Con una sesión en marcha se vuelve a ella; dentro ya se puede conversar.
  if (s && !datos.entrada) return enSesion();
  if (modo !== 'conversar') return { el: preparar(ir, datos.tarea), cerrar: cancelarDictado };
  const c = vistaConversar(ir, datos);
  if (!s) c.el.prepend(modos(ir));
  return c;
}
