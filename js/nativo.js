// Puente con el teléfono. En el navegador `nativo` es false y nada de esto se usa.
const C = window.capacitorExports?.Capacitor;
export const nativo = !!C?.isNativePlatform();
// iPhone o iPad en el navegador (con ?iphone en la dirección se puede probar en el computador).
export const iphone = !nativo && (/iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) || new URLSearchParams(location.search).has('iphone'));
const plugin = n => nativo ? C.registerPlugin(n) : null;

export const Diario = plugin('Diario');
export const Voz = plugin('Voz');
export const Qwen = plugin('Qwen');
export const Avisos = plugin('LocalNotifications');
export const App = plugin('App');
export const Archivos = plugin('Filesystem');
export const Compartir = plugin('Share');
