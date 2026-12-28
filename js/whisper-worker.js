// Whisper corre aparte para no congelar la pantalla. El audio no sale del teléfono.
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

let modelo = null;
const cargar = () => modelo ??= pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', { device: 'wasm', dtype: 'q8' })
  .catch(e => { modelo = null; throw e; });

onmessage = async ({ data: { id, audio } }) => {
  try {
    const transcribir = await cargar();
    if (!audio) return;
    const r = await transcribir(audio, { language: 'spanish', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
    postMessage({ id, texto: r.text.trim() });
  } catch (e) {
    console.error(e);
    if (audio) postMessage({ id, error: true });
  }
};
