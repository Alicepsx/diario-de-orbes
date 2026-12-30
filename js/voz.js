// Única puerta a la voz: el resto de la app solo usa dictar, cancelarDictado, hablar y callar.
import { ajustes, leer, guardar } from './datos.js';
import { avisar } from './util.js';
import { nativo, iphone, Voz } from './nativo.js';
import { ReconocedorLocal } from './voz-local.js';

// null = aún no se sabe, true = el teléfono transcribe solo, false = usa un servicio que puede ir por internet
export const dictado = { local: iphone ? true : null };

// Imita al reconocedor del navegador, pero usa el del teléfono.
let sesiones = 0;
const abiertos = new Map();
if (nativo) Voz.addListener('voz', ev => {
  if (ev.tipo === 'pausa') { [...abiertos.values()].forEach(r => r.acabar('pausa')); return; }
  dictado.local = ev.local;
  abiertos.get(ev.sesion)?.recibir(ev);
});
class ReconocedorNativo {
  start() {
    this.sesion = ++sesiones;
    abiertos.set(this.sesion, this);
    Voz.escuchar({ sesion: this.sesion, idioma: this.lang }).catch(e => this.acabar(e.code || 'service-not-allowed'));
  }
  recibir({ tipo, valor }) {
    if (tipo === 'texto') this.onresult?.({ results: [[{ transcript: valor }]] });
    else if (tipo === 'fin') this.acabar();
    else if (tipo === 'error') this.acabar(valor);
  }
  acabar(error) {
    if (!abiertos.delete(this.sesion)) return;
    if (error) this.onerror?.({ error });
    this.onend?.();
  }
  stop() {
    const s = this.sesion;
    if (!abiertos.has(s)) { this.onend?.(); return; }
    Voz.parar();
    setTimeout(() => { if (abiertos.has(s)) { Voz.cancelar(); this.acabar(); } }, 2500); // por si el servicio no contesta
  }
  abort() { if (abiertos.delete(this.sesion)) Voz.cancelar(); }
}

const Reconocedor = nativo ? ReconocedorNativo : iphone ? ReconocedorLocal : window.SpeechRecognition || window.webkitSpeechRecognition;
export const hayDictado = !!Reconocedor;

const ERRORES = {
  'not-allowed': nativo ? 'No tengo permiso para usar el micrófono. Actívalo en los ajustes del teléfono, en los permisos de esta app.' : 'No tengo permiso para usar el micrófono. Actívalo en el candado de la barra de direcciones.',
  'service-not-allowed': nativo ? 'Este teléfono no tiene dictado activo. Instala o actualiza la app de Google.' : 'Este navegador no permite el dictado. Prueba con Chrome.',
  'audio-capture': 'No encuentro un micrófono disponible.',
  'pausa': 'Dejé de escuchar porque saliste de la app.',
  'network': iphone ? 'No pude transcribir. La primera vez se necesita internet para descargar la voz.' : 'El dictado necesita internet y no pudo conectar.',
  'language-not-supported': 'El dictado en español no está disponible aquí.',
};

let activo = null;
export const cancelarDictado = () => activo?.cancelar();

// parcial(texto): texto acumulado. fin(texto): al parar. error(mensaje).
// silencio: ms sin hablar tras los que termina solo (0 = no termina solo).
export function dictar({ parcial, fin, error, silencio = 0 }) {
  cancelarDictado();
  callar();
  if (!hayDictado) { error('Este navegador no tiene dictado. Prueba con Chrome, o escribe.'); return null; }

  let base = '', actual = '', parado = false, reloj, arranque = 0, cortos = 0, fallos = 0, reintento = null;
  const total = () => (base + ' ' + actual).replace(/\s+/g, ' ').trim();
  const r = new Reconocedor();
  r.lang = /^es-[A-Z]{2}$/.test(navigator.language) ? navigator.language : 'es-MX';
  r.interimResults = true;
  r.continuous = !/Android/.test(navigator.userAgent); // en Android el modo continuo repite frases

  const soltar = () => { clearTimeout(reloj); clearTimeout(reintento); reintento = null; r.onpausa = null; if (activo === control) activo = null; };
  const control = {
    parar() {
      if (parado) return;
      parado = true; clearTimeout(reloj);
      if (reintento !== null) { soltar(); fin(total()); } // justo entre una escucha y la siguiente
      else r.stop();
    },
    cancelar() { parado = true; soltar(); r.onresult = r.onend = r.onerror = null; r.abort(); },
  };
  if (iphone) { r.silencio = silencio; r.onpausa = () => control.parar(); }
  r.onresult = ev => {
    fallos = cortos = 0;
    actual = [...ev.results].map(x => x[0].transcript).join(' ');
    parcial(total());
    if (silencio && !iphone) { clearTimeout(reloj); reloj = setTimeout(control.parar, silencio); }
  };
  r.onerror = ev => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    // Un tropiezo del servicio a mitad de lo que se cuenta no corta la grabación: se vuelve a escuchar.
    const grave = ['not-allowed', 'service-not-allowed', 'language-not-supported', 'pausa'].includes(ev.error);
    if (!iphone && !grave && total() && ++fallos <= 5) return;
    control.cancelar();
    error(ERRORES[ev.error] || 'El dictado se detuvo. Inténtalo otra vez.', total());
  };
  r.onend = () => {
    base = total(); actual = '';
    if (parado) { soltar(); fin(base); return; }
    if (iphone) return arrancar();
    cortos = Date.now() - arranque < 500 ? cortos + 1 : 0;
    if (cortos > 8) { soltar(); error('El dictado no está respondiendo. Puedes escribir mientras tanto.', base); return; }
    // El teléfono y el navegador cortan en las pausas: seguimos escuchando hasta que toques «Parar».
    // Un respiro antes de volver a empezar, porque algunos teléfonos aún no sueltan el micrófono.
    reintento = setTimeout(arrancar, 250 + cortos * 250);
  };
  const arrancar = () => {
    reintento = null; arranque = Date.now();
    try { r.start(); } catch (e) { console.error(e); r.onend?.(); }
  };
  activo = control;
  // La primera vez, si el audio puede salir del dispositivo, se avisa antes de abrir el micrófono.
  if (iphone || dictado.local === true || leer('avisoVoz', false)) arrancar();
  else avisar('Antes de dictar', nativo
    ? 'Según tu teléfono, tu voz puede enviarse a su servicio de dictado (suele ser Google) para convertirla en texto. Neuroespacio no guarda el audio. Si prefieres que no, puedes escribir.'
    : 'Este navegador puede enviar tu voz a su proveedor para convertirla en texto. Neuroespacio no guarda el audio. Si prefieres que no, puedes escribir.',
  ['Entendido, dictar', 'Prefiero escribir']).then(i => {
    if (i === 0) guardar('avisoVoz', true);
    if (activo !== control) return; // ya se cambió de pantalla
    if (i === 0) arrancar();
    else { control.cancelar(); error('No abrí el micrófono. Puedes escribir.', ''); }
  });
  return control;
}

let terminarVoz = null;
export function callar() {
  if (nativo) { Voz.callar(); return; }
  window.speechSynthesis?.cancel();
  terminarVoz?.();
}
// Habla y espera a terminar. Si la voz está apagada, termina enseguida.
export function hablar(texto, forzar = false) {
  callar();
  if (nativo) return (ajustes.voz || forzar) && texto ? Voz.hablar({ texto, velocidad: ajustes.velocidad }).catch(() => {}) : Promise.resolve();
  if (!window.speechSynthesis || !(ajustes.voz || forzar) || !texto) return Promise.resolve();
  return new Promise(listo => {
    const u = new SpeechSynthesisUtterance(texto);
    const voces = speechSynthesis.getVoices().filter(v => v.lang.startsWith('es'));
    u.voice = voces.find(v => v.localService) || voces[0] || null;
    u.lang = u.voice?.lang || 'es-MX';
    u.rate = ajustes.velocidad;
    const tope = setTimeout(() => terminarVoz?.(), 4000 + texto.length * 130 / ajustes.velocidad);
    const fin = () => { clearTimeout(tope); if (terminarVoz === fin) terminarVoz = null; listo(); };
    terminarVoz = fin;
    u.onend = u.onerror = fin;
    speechSynthesis.speak(u);
  });
}
window.speechSynthesis?.getVoices(); // Chrome las carga en segundo plano
