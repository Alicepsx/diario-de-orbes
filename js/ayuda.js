// Líneas de ayuda en Chile, revisadas en diciembre de 2026 en páginas oficiales (Minsal, Salud Responde,
// SernamEG, ficha del ISL, INJUV y Quédate). Volver a revisarlas antes de cada versión pública.
import { h } from './util.js';

const fuera = { target: '_blank', rel: 'noopener noreferrer' };
const llamar = (numero, texto) => ({ href: `tel:${numero}`, texto });
const web = (href, texto) => ({ href, texto, web: true });

const LINEAS = [
  { nombre: 'Prevención del suicidio', nota: 'Gratis, todo el día, desde celulares. Atienden psicólogas y psicólogos.', accion: llamar('*4141', 'Llamar al *4141') },
  { nombre: 'SAMU: emergencia médica', nota: 'Si hay riesgo de vida ahora. Gratis, todo el día.', accion: llamar('131', 'Llamar al 131') },
  { nombre: 'Carabineros: emergencia', nota: 'Si alguien te está agrediendo o corres peligro. Gratis, todo el día.', accion: llamar('133', 'Llamar al 133') },
  { nombre: 'Salud Responde', nota: 'Orientación y contención, todo el día.', accion: llamar('6003607777', 'Llamar al 600 360 7777') },
  { nombre: 'Quédate: chat escrito', nota: 'Sin hablar. Con psicólogas y psicólogos, de 10:00 a 22:00. Programa de la Región Metropolitana.', accion: web('https://quedate.saludoriente.cl/', 'Abrir el chat') },
  { nombre: 'Hablemos de Todo: chat escrito', nota: 'Sin hablar. Hasta los 29 años. Revisa el horario en la página.', accion: web('https://hablemosdetodo.injuv.gob.cl/', 'Abrir el chat') },
  { nombre: 'Personas sordas: lengua de señas', nota: 'Salud Responde agenda una videollamada en LSCh. No es inmediata: lunes a viernes, en horario de oficina.', accion: web('https://saludresponde.minsal.cl/atencion-de-salud-en-lengua-de-senas-chilena/', 'Ver cómo pedirla') },
  { nombre: 'Violencia en la familia', nota: 'Fono Familia de Carabineros. Todo el día.', accion: llamar('149', 'Llamar al 149') },
  { nombre: 'Niñas, niños y adolescentes', nota: 'Fono Niños de Carabineros. Gratis y confidencial.', accion: llamar('147', 'Llamar al 147') },
  { nombre: 'Violencia contra la mujer', nota: 'Gratis, de 8:00 a 00:00, todos los días. WhatsApp: +56 9 9700 7000.', accion: llamar('1455', 'Llamar al 1455') },
];

export const listaAyuda = () => h('div', { class: 'pila' },
  h('ul', { class: 'pasos' }, LINEAS.map(l => h('li', {}, h('div', {},
    h('strong', {}, l.nombre), h('p', { class: 'nota' }, l.nota),
    h('a', { href: l.accion.href, ...(l.accion.web && fuera) }, l.accion.texto))))),
  h('p', { class: 'nota' }, 'Fuera de Chile: ', h('a', { href: 'https://findahelpline.com', ...fuera }, 'findahelpline.com')));
