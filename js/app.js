import { aplicarAjustes } from './datos.js';
import { cancelarDictado, callar } from './voz.js';
import { vistaHoy, vistaEntrada } from './hoy.js';
import { vistaCalendario } from './calendario.js';
import { vistaCompania, iniciarCompania } from './compania.js';
import { vistaRecordar, iniciarRecordatorios } from './recordar.js';
import { vistaAjustes } from './ajustes.js';
import { vistaComunicar } from './comunicar.js';
import { vistaRespirar } from './respirar.js';
import { vistaVaciar } from './vaciar.js';
import { reactivar } from './ia.js';
import { tutorialSiEsNuevo } from './tutorial.js';
import { nativo, iphone, App } from './nativo.js';
import { despertarSonido } from './util.js';

const VISTAS = { hoy: vistaHoy, entrada: vistaEntrada, calendario: vistaCalendario, recordar: vistaRecordar, compania: vistaCompania, comunicar: vistaComunicar, respirar: vistaRespirar, vaciar: vistaVaciar, ajustes: vistaAjustes };
const principal = document.getElementById('vista');
let cerrar = null, actual = null;

export function ir(ruta, datos = {}) {
  actual = ruta;
  cerrar?.();
  cancelarDictado();
  callar();
  const r = VISTAS[ruta](ir, datos);
  cerrar = r.cerrar || null;
  principal.replaceChildren(r.el || r);
  principal.scrollTop = 0;
  principal.focus({ preventScroll: true });
  const seccion = ruta === 'entrada' ? (datos.editando ? 'calendario' : 'hoy') : ruta === 'vaciar' ? 'hoy' : ruta;
  document.querySelectorAll('nav button').forEach(b =>
    b.dataset.ruta === seccion ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}

aplicarAjustes();
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => ir(b.dataset.ruta)));
document.getElementById('ir-ajustes').addEventListener('click', () => ir('ajustes'));
ir('hoy');
iniciarCompania(ir);
iniciarRecordatorios(ir);
tutorialSiEsNuevo(ir);
setTimeout(reactivar, 3000); // primero que la pantalla responda; después se carga Qwen
navigator.storage?.persist?.();
if (iphone) despertarSonido();
if (!nativo) navigator.serviceWorker?.register('sw.js').catch(e => console.error(e));

// Botón o gesto «atrás» de Android
if (nativo) App.addListener('backButton', () => {
  const d = document.querySelector('dialog[open]');
  if (d?.id === 'tutorial') d.dispatchEvent(new Event('close')); // se cierra y se limpia al instante
  else if (d) d.close();
  else if (document.documentElement.dataset.respira) ir('respirar');
  else if (actual !== 'hoy') ir('hoy');
  else App.minimizeApp();
});
