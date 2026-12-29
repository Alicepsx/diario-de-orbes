// Avisos del teléfono. Cada función usa su propio tramo de números para no borrar los de la otra.
import { avisar, toast, entregar, nuevoId } from './util.js';
import { leer, guardar } from './datos.js';
import { nativo, Avisos } from './nativo.js';

export const COMPANIA = 1, RECORDATORIOS = 1000;
const delTramo = base => n => n.id >= base && n.id < base + 999;

export async function pedirAvisos() {
  if (!nativo) return;
  try {
    await Avisos.createChannel({ id: 'compania', name: 'Body doubling', importance: 4, vibration: true });
    // visibility 0: con la pantalla bloqueada, Android puede ocultar el detalle
    await Avisos.createChannel({ id: 'recordatorios', name: 'Neurorecordatorio', importance: 4, vibration: true, visibility: 0 });
    if ((await Avisos.requestPermissions()).display !== 'granted') { toast('Sin permiso de notificaciones solo podré avisarte con la app abierta.'); return; }
    if ((await Avisos.checkExactNotificationSetting()).exact_alarm === 'granted' || leer('exactas', false)) return;
    guardar('exactas', true); // se pregunta una sola vez
    if (await avisar('Recordatorios a tiempo', 'Para avisarte a la hora exacta con la pantalla apagada, Android pide un permiso aparte. Sin él puedo llegar unos minutos tarde.', ['Dar permiso', 'Ahora no']) === 0) await Avisos.changeExactNotificationSetting();
  } catch (e) { console.error(e); }
}

// Reemplaza todos los avisos de un tramo por la lista nueva. Con `limpiar` quita también los que ya se mostraron.
let cola = Promise.resolve();
export function programar(base, lista, limpiar = false) {
  if (!nativo) return cola;
  return cola = cola.then(async () => {
    const viejos = (await Avisos.getPending()).notifications.filter(delTramo(base)).map(({ id }) => ({ id }));
    if (viejos.length) await Avisos.cancel({ notifications: viejos });
    if (limpiar) {
      const vistos = (await Avisos.getDeliveredNotifications()).notifications.filter(delTramo(base));
      if (vistos.length) await Avisos.removeDeliveredNotifications({ notifications: vistos });
    }
    if (lista.length) await Avisos.schedule({ notifications: lista.map(({ en, ...n }, i) => ({ ...n, id: base + i, schedule: { at: new Date(en), allowWhileIdle: true } })) });
  }).catch(e => console.error(e));
}

// Pasa algo al calendario del teléfono, con alarmas que suenan aunque la app esté cerrada.
export function alCalendario({ texto, inicio, regla = '', alarmas = ['PT0S'] }) {
  const dos = n => String(n).padStart(2, '0'), d = new Date(inicio);
  const local = `${d.getFullYear()}${dos(d.getMonth() + 1)}${dos(d.getDate())}T${dos(d.getHours())}${dos(d.getMinutes())}00`;
  const t = texto.replace(/[\\;,]/g, '\\$&').replace(/\n/g, ' ');
  return entregar('recordatorio.ics', ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Diario de orbes//ES', 'BEGIN:VEVENT',
    `UID:${nuevoId()}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${local}`, 'DURATION:PT15M', regla && `RRULE:${regla}`, `SUMMARY:${t}`,
    ...alarmas.flatMap(a => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${t}`, `TRIGGER:${a}`, 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR', ''].filter((x, i, l) => x || i === l.length - 1).join('\r\n'), 'text/calendar');
}
