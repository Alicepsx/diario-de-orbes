// Ayuda a la vista cuando aparece un tema delicado, y la persona de confianza.
// La app nunca llama ni envía nada sola: solo abre el teléfono o el mensaje, y quien decide es la persona.
import { h, toast } from './util.js';
import { leer, guardar } from './datos.js';
import { listaAyuda } from './ayuda.js';

export const MENSAJE = 'Hola, no estoy bien y me haría bien hablar contigo. ¿Puedes?';
export const contacto = () => leer('contacto', null);

const fuera = { target: '_blank', rel: 'noopener noreferrer' };
const accion = (href, texto, extra = {}) => h('a', { class: 'accion', href, ...extra }, texto);

const tel = (n, texto) => () => accion(`tel:${n}`, texto);
const L4141 = tel('*4141', 'Llamar al *4141 (prevención del suicidio)');
const L131 = tel('131', 'Llamar al 131 (emergencia médica)');
const SALUD = tel('6003607777', 'Llamar a Salud Responde');
const CHAT = () => accion('https://quedate.saludoriente.cl/', 'Chat escrito con psicólogos (10 a 22 h)', fuera);
const BOTONES = {
  crisis: [L4141, L131, CHAT],
  comida: [SALUD, CHAT, L131],
  violencia: [tel('133', 'Llamar al 133 (Carabineros)'), tel('149', 'Llamar al 149 (violencia en la familia)'), tel('1455', 'Llamar al 1455 (violencia contra la mujer)'), tel('147', 'Llamar al 147 (menores de 18)')],
  sobredosis: [L131],
  voces: [SALUD, L4141, L131],
};

// Botones para escribirle o llamarle. El mensaje es el que la persona dejó escrito, nunca el diario.
function escribirle(c) {
  const numero = c.numero.replace(/[^\d+]/g, ''), cifras = numero.replace(/\D/g, '');
  const paraWa = cifras.length === 9 && cifras[0] === '9' ? '56' + cifras : cifras.length >= 10 ? cifras : null;
  const texto = encodeURIComponent(c.mensaje || MENSAJE);
  const iOS = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  return [
    accion(`tel:${numero}`, `Llamar a ${c.nombre}`),
    accion(`sms:${numero}${iOS ? '&' : '?'}body=${texto}`, `Mensaje de texto a ${c.nombre}`),
    paraWa && accion(`https://wa.me/${paraWa}?text=${texto}`, `WhatsApp a ${c.nombre}`, fuera),
  ];
}

export function tarjetaAlerta(tema) {
  const persona = h('div', { class: 'alerta-botones' });
  const pintar = () => {
    const c = contacto();
    persona.replaceChildren(...(c ? escribirle(c).filter(Boolean)
      : [h('button', { onclick: () => editarContacto(pintar) }, 'Agregar una persona de confianza')]));
  };
  pintar();
  return h('section', { class: 'panel alerta', 'aria-label': 'Ayuda ahora' },
    h('h2', {}, 'No tienes que pasar esto a solas'),
    h('div', { class: 'alerta-botones' }, (BOTONES[tema] || BOTONES.crisis).map(b => b())),
    persona,
    h('p', { class: 'nota' }, 'Nada se envía solo: tú decides si llamas o escribes.'),
    h('details', {}, h('summary', {}, 'Más líneas de ayuda'), listaAyuda()));
}

function ventana(...contenido) {
  const d = h('dialog', {}, ...contenido);
  d.addEventListener('close', () => d.remove());
  document.body.append(d);
  d.showModal();
  return d;
}

// La misma ayuda en una ventana, para el diario y «Vaciar la cabeza».
export function alertaDialogo(tema, texto) {
  const d = ventana(h('h2', {}, 'Me importa cómo estás'), h('p', {}, texto), tarjetaAlerta(tema),
    h('div', { class: 'fila' }, h('button', { class: 'fuerte', onclick: () => d.close() }, 'Cerrar')));
}

export function formContacto(alGuardar = () => {}) {
  const c = contacto() || {};
  const nombre = h('input', { value: c.nombre || '', maxlength: 40, autocomplete: 'off' });
  const numero = h('input', { type: 'tel', value: c.numero || '', maxlength: 20, autocomplete: 'off', placeholder: '+56 9 1234 5678' });
  const mensaje = h('textarea', { rows: 3, value: c.mensaje || MENSAJE, maxlength: 300 });
  const ayuda = h('p', { class: 'nota', role: 'alert' });
  const quitar = h('button', {
    class: 'suave', onclick: () => {
      guardar('contacto', null); nombre.value = numero.value = ''; mensaje.value = MENSAJE; quitar.hidden = true;
      toast('Contacto quitado'); alGuardar();
    }
  }, 'Quitar');
  quitar.hidden = !c.numero;
  return h('div', { class: 'pila' },
    h('label', { class: 'campo' }, 'Nombre', nombre),
    h('label', { class: 'campo' }, 'Teléfono', numero),
    h('label', { class: 'campo' }, 'Mensaje que quieres tener listo', mensaje),
    ayuda,
    h('div', { class: 'fila' }, h('button', {
      class: 'fuerte', onclick: () => {
        const n = nombre.value.trim(), t = numero.value.trim();
        if (!n || t.replace(/\D/g, '').length < 8) { ayuda.textContent = 'Falta el nombre o un teléfono completo.'; return; }
        guardar('contacto', { nombre: n, numero: t, mensaje: mensaje.value.trim() || MENSAJE });
        ayuda.textContent = ''; quitar.hidden = false; toast('Guardado'); alGuardar();
      }
    }, 'Guardar contacto'), quitar));
}

function editarContacto(alGuardar) {
  const d = ventana(h('h2', {}, 'Persona de confianza'), formContacto(() => { alGuardar(); d.close(); }),
    h('div', {}, h('button', { class: 'suave', onclick: () => d.close() }, 'Cerrar')));
}
