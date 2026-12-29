// Dictado para iPhone: el de Safari falla en las apps instaladas, así que grabamos y transcribimos con Whisper.
// Imita al reconocedor del navegador. Además avisa (onpausa) cuando la persona deja de hablar.
import { toast } from './util.js';
import { ajustes, ajustar } from './datos.js';

// En iPad se usa por defecto el modelo grande: entiende bastante mejor la voz bajita. En iPhone, con menos memoria, el pequeño.
const esIpad = /iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const vozPrecisa = () => ajustes.vozPrecisa ?? esIpad;
const MARCA = 'vozPrecisaCargando'; // si la app se cerró cargando el grande, no se insiste solo
export const olvidarFalloDeVoz = () => localStorage.removeItem(MARCA);
function elegirModelo() {
  if (!vozPrecisa()) return 'base';
  if (localStorage.getItem(MARCA)) { olvidarFalloDeVoz(); ajustar({ vozPrecisa: false }); return 'base'; }
  return 'small';
}
let listoGrande = false;

let trabajador = null, turno = 0, contexto = null, primera = true;
const pendientes = new Map();
function whisper() {
  if (trabajador) return trabajador;
  trabajador = new Worker(new URL('./whisper-worker.js', import.meta.url), { type: 'module' });
  trabajador.onmessage = ({ data }) => {
    if (data.listo === 'small' || data.id) { olvidarFalloDeVoz(); listoGrande ||= data.listo === 'small'; }
    pendientes.get(data.id)?.(data); pendientes.delete(data.id);
  };
  trabajador.onerror = () => { pendientes.forEach(f => f({ error: true })); pendientes.clear(); trabajador = null; };
  return trabajador;
}
const transcribir = (audio, modelo) => new Promise(listo => {
  const id = ++turno;
  pendientes.set(id, listo);
  whisper().postMessage({ id, audio, modelo }, [audio.buffer]);
});

// iPhone y iPad a veces entregan el audio muy bajito: todo se mide en relación con el ruido de fondo, no con un número fijo.
const volumenDe = m => Math.sqrt(m.reduce((s, x) => s + x * x, 0) / m.length);
function hayVoz(audio) {
  const v = [];
  for (let i = 0; i + 1600 <= audio.length; i += 1600) v.push(volumenDe(audio.subarray(i, i + 1600)));
  v.sort((a, b) => a - b);
  const fondo = v[Math.floor(v.length * .1)] ?? 0, fuerte = v.at(-1) ?? 0;
  return fuerte > .0015 && (fuerte > fondo * 2 || fuerte > .02);
}
// Safari deja el audio «interrumpido» tras una llamada o al cambiar de app; ahí hay que crearlo de nuevo.
async function despertarAudio() {
  if (contexto && ['interrupted', 'closed'].includes(contexto.state)) { contexto.close().catch(() => {}); contexto = null; }
  contexto ??= new AudioContext();
  await Promise.race([contexto.resume().catch(() => {}), new Promise(r => setTimeout(r, 500))]); // a veces no responde
}

export class ReconocedorLocal {
  silencio = 0; // ms callada la persona para avisar (0 = no avisa)

  async start() {
    this.vivo = true;
    const despierto = despertarAudio(); // antes de cualquier espera, mientras dura el toque en la pantalla
    this.modelo = elegirModelo();
    if (this.modelo === 'small' && !listoGrande) localStorage.setItem(MARCA, '1');
    whisper().postMessage({ modelo: this.modelo });
    if (primera) { primera = false; toast(`La primera vez descargo la voz (unos ${this.modelo === 'small' ? 240 : 80} MB). Puede tardar un poco.`); }
    try {
      this.pista = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      this.fallar(e.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
      return;
    }
    await despierto;
    if (!this.vivo) return this.soltar();
    const trozos = [];
    this.grabadora = new MediaRecorder(this.pista);
    this.grabadora.ondataavailable = e => trozos.push(e.data);
    this.grabadora.onstop = () => this.entregar(new Blob(trozos, { type: this.grabadora.mimeType }));
    this.grabadora.start();
    this.vigilar();
  }

  // Mide el volumen para saber si habló y cuándo se quedó callada.
  vigilar() {
    const fuente = contexto.createMediaStreamSource(this.pista), medidor = contexto.createAnalyser();
    fuente.connect(medidor);
    const muestra = new Float32Array(medidor.fftSize);
    let ultima = 0, hablo = false, fondo = .003;
    this.reloj = setInterval(() => {
      medidor.getFloatTimeDomainData(muestra);
      const volumen = volumenDe(muestra);
      fondo = Math.min(volumen, fondo * 1.02 + .00002);
      if (volumen > Math.min(.03, Math.max(.004, fondo * 3))) { hablo = true; ultima = Date.now(); }
      else if (hablo && this.silencio && Date.now() - ultima > this.silencio) { this.silencio = 0; this.onpausa?.(); }
    }, 100);
    this.fuente = fuente;
  }

  soltar() {
    clearInterval(this.reloj);
    this.fuente?.disconnect();
    this.pista?.getTracks().forEach(t => t.stop());
  }

  async entregar(sonido) {
    this.soltar();
    if (!this.vivo) return;
    try {
      // Whisper pide el audio a 16 000 muestras por segundo.
      const a16k = new OfflineAudioContext(1, 1, 16000);
      const audio = (await a16k.decodeAudioData(await sonido.arrayBuffer())).getChannelData(0).slice();
      // Se decide con lo grabado, no con el medidor: si el medidor falla en Safari, no se pierde lo dicho.
      let texto = '';
      if (hayVoz(audio)) {
        toast('Escribiendo lo que dijiste… puede tardar unos segundos.');
        const r = await transcribir(audio, this.modelo);
        if (!this.vivo) return;
        if (r.error) return this.fallar('network');
        texto = r.texto;
      }
      if (texto) this.onresult?.({ results: [[{ transcript: texto }]] });
      else toast('No te alcancé a oír. Acércate un poco al micrófono e inténtalo otra vez.');
    } catch (e) { console.error(e); return this.fallar('audio-capture'); }
    this.onend?.();
  }

  fallar(error) { this.soltar(); this.onerror?.({ error }); this.onend?.(); }
  stop() {
    if (this.grabadora?.state === 'recording') this.grabadora.stop();
    else { this.vivo = false; this.soltar(); this.onend?.(); }
  }
  abort() {
    this.vivo = false;
    if (this.grabadora?.state === 'recording') this.grabadora.stop();
    this.soltar();
  }
}
