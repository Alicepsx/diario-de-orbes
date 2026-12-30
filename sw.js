// Para abrir sin internet. Lo propio: primero la red (así llegan las actualizaciones). Librerías con versión fija: primero la copia.
const CAJA = 'diario-v1';
const PROPIOS = ['./', 'index.html', 'estilos.css', 'manifest.webmanifest', 'ondas-claro.svg', 'ondas-oscuro.svg', 'icono-180.png', 'icono-192.png', 'icono-512.png',
  ...['app', 'comunicar', 'respirar', 'guias', 'guiada', 'derivar', 'tutorial', 'ayuda', 'ejercicios', 'ajustes', 'boveda', 'calendario', 'charla', 'compania', 'datos', 'emociones', 'entender', 'avisos', 'recordar', 'hoy', 'ia', 'ia-iphone', 'ia-worker', 'nativo', 'util', 'voz', 'voz-local', 'herramientas', 'vaciar', 'alerta', 'whisper-worker', 'vendor/capacitor'].map(n => `js/${n}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CAJA).then(c => c.addAll(PROPIOS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const libreria = url.hostname === 'cdn.jsdelivr.net';
  if (e.request.method !== 'GET' || (url.origin !== location.origin && !libreria)) return; // los modelos tienen su propia copia
  e.respondWith((async () => {
    const caja = await caches.open(CAJA);
    const copia = await caja.match(e.request, { ignoreSearch: !libreria });
    if (libreria && copia) return copia;
    try {
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(caja.put(e.request, r.clone()));
      return r;
    } catch (err) {
      if (copia) return copia;
      throw err;
    }
  })());
});
