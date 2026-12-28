// Dictado para iPhone: el de Safari falla en las apps instaladas, así que grabamos y transcribimos con Whisper.
// Imita al reconocedor del navegador. Además avisa (onpausa) cuando la persona deja de hablar.
import { toast } from './util.js';

let trabajador = null, turno = 0, contexto = null, primera = true;
const pendientes = new Map();
function whisper() {
  if (trabajador) return trabajador;
  trabajador = new Worker(new URL('./whisper-worker.js', import.meta.url), { type: 'module' });
  trabajador.onmessage = ({ data }) => { pendientes.get(data.id)?.(data); pendientes.delete(data.id); };
  trabajador.onerror = () => { pendientes.forEach(f => f({ error: true })); pendientes.clear(); trabajador = null; };
  return trabajador;
}
const transcribir = audio => new Promise(listo => {
  const id = ++turno;
  pendientes.set(id, listo);
  whisper().postMessage({ id, audio }, [audio.buffer]);
});

export class ReconocedorLocal {
  silencio = 0; // ms callada la persona para avisar (0 = no avisa)

  async start() {
    this.vivo = true;
    contexto ??= new AudioContext();
    contexto.resume();
    whisper().postMessage({});
    if (primera) { primera = false; toast('La primera vez descargo la voz (unos 80 MB). Puede tardar un poco.'); }
    try {
      this.pista = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) {
      this.fallar(e.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture');
      return;
    }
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
    this.hablo = false;
    let ultima = 0;
    this.reloj = setInterval(() => {
      medidor.getFloatTimeDomainData(muestra);
      const volumen = Math.sqrt(muestra.reduce((s, x) => s + x * x, 0) / muestra.length);
      if (volumen > .02) { this.hablo = true; ultima = Date.now(); }
      else if (this.hablo && this.silencio && Date.now() - ultima > this.silencio) { this.silencio = 0; this.onpausa?.(); }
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
    if (this.hablo) {
      toast('Escribiendo lo que dijiste…');
      try {
        // Whisper pide el audio a 16 000 muestras por segundo.
        const a16k = new OfflineAudioContext(1, 1, 16000);
        const audio = (await a16k.decodeAudioData(await sonido.arrayBuffer())).getChannelData(0).slice();
        const r = await transcribir(audio);
        if (!this.vivo) return;
        if (r.error) return this.fallar('network');
        if (r.texto) this.onresult?.({ results: [[{ transcript: r.texto }]] });
      } catch (e) { console.error(e); return this.fallar('audio-capture'); }
    }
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
