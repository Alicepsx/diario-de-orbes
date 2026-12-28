import { WebWorkerMLCEngineHandler } from 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm';
const m = new WebWorkerMLCEngineHandler();
self.onmessage = e => m.onmessage(e);
