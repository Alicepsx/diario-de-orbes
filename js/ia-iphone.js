// Qwen en iPhone: un modelo más pequeño (Qwen3 de 0.6B) con llama.cpp en WebAssembly (wllama).
// El motor de los computadores (WebLLM) pide más memoria de la que Safari deja usar.
const BASE = 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/';
const ORIGEN = { repo: 'unsloth/Qwen3-0.6B-GGUF', file: 'Qwen3-0.6B-Q4_K_M.gguf' };

export async function cargarIphone(progreso) {
  const { Wllama } = await import(BASE + 'index.js');
  const { default: wasm, WasmCompatFromCDN } = await import(BASE + 'wasm-from-cdn.js');
  const w = new Wllama(wasm);
  w.setCompat(WasmCompatFromCDN); // Safari necesita la versión compatible
  await w.loadModelFromHF(ORIGEN, {
    n_ctx: 2048, n_gpu_layers: 0, useCache: true, // sin GPU: en iPhone es lo que menos se cae
    progressCallback: ({ loaded, total }) => progreso(total ? loaded / total : 0),
  });
  let corte = null;
  return {
    iphone: true,
    async responder(messages, parcial) {
      corte = new AbortController();
      let texto = '';
      try {
        const flujo = await w.createChatCompletion({
          messages, stream: true, max_tokens: 160, temperature: .7,
          chat_template_kwargs: { enable_thinking: false }, abortSignal: corte.signal,
        });
        for await (const c of flujo) { texto += c.choices[0]?.delta?.content || ''; parcial(texto); }
      } catch (e) { if (!corte.signal.aborted) throw e; }
      return texto;
    },
    detener: () => corte?.abort(),
    cerrar: () => w.exit().catch(e => console.error(e)),
    async borrar() { await this.cerrar(); await w.cacheManager.clear(); },
  };
}
