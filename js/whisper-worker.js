// Whisper corre aparte para no congelar la pantalla. El audio no sale del teléfono.
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

const cargados = {};
const cargar = nombre => cargados[nombre] ??= pipeline('automatic-speech-recognition', `onnx-community/whisper-${nombre}`, { device: 'wasm', dtype: 'q8' })
  .catch(e => { delete cargados[nombre]; throw e; });

onmessage = async ({ data: { id, audio, modelo } }) => {
  try {
    // Si el modelo grande no carga en este equipo, se sigue con el pequeño.
    const transcribir = await cargar(modelo).catch(e => { if (modelo === 'base') throw e; console.error(e); return cargar('base'); });
    if (!audio) return postMessage({ listo: modelo });
    const r = await transcribir(audio, { language: 'spanish', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ id, texto: r.text.trim() });
  } catch (e) {
    console.error(e);
    if (audio) postMessage({ id, error: true });
  }
};
