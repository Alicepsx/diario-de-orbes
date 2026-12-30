// Recorrido del primer ingreso: una idea por paso, con la pantalla de la que se habla a la vista.
import { h } from './util.js';
import { ajustes, ajustar, leer, guardar } from './datos.js';
import { hablar, callar } from './voz.js';

const PASOS = [
  { ruta: 'hoy', titulo: 'Te damos la bienvenida', textos: ['Neuroespacio es un lugar para tus emociones, tus recordatorios y tus momentos difíciles.', 'Esto está hecho para ser como una «navaja suiza» para el cerebro neurodivergente, desde mi experiencia y la de mi alrededor neurodivertido.', 'Es una ayuda, no una solución, pero está pensado para aliviar cosas cotidianas que nos toman mucha energía.', 'Este recorrido es corto. Puedes saltarlo y volver a verlo en Ajustes.'], accesible: true },
  { ruta: 'hoy', titulo: 'Hoy: tu emoción', textos: ['Toca una o varias emociones y se mezclan en tu orbe. Si cuesta ponerle nombre, abre «Me cuesta ponerle nombre».', 'Después toca «Hablar» o «Escribir» para hacer tu entrada del diario. Si solamente quieres poner tu emoción, también lo puedes dejar así con «Guardar solo el orbe».', 'En tu entrada, «¿Qué emoción puede ser?» te sugiere nombres. Y si tienes la cabeza llena, usa «Vaciar la cabeza»: separa las cosas y tú decides cuáles se quedan.'] },
  { ruta: 'calendario', titulo: 'Calendario', textos: ['Cada día guarda tus orbes.', 'Toca un día para ver o añadir entradas. En «Cronología» puedes buscar.'] },
  { ruta: 'recordar', titulo: 'Recordar', textos: ['Di o escribe algo como «la luz, el 15 de cada mes».', 'La app te muestra lo que entendió y tú confirmas antes de guardar.', 'Al tocar «Hecho» queda abajo, en la lista de lo hecho. Si se repite, además pasa sola a la próxima fecha.'] },
  { ruta: 'respirar', titulo: 'Respirar', textos: ['Elige lo que necesitas: dormir, un ataque de ansiedad, un meltdown o estar por desbordarte.', 'Al tocar una opción, empieza. «Parar» siempre está a la vista.', 'Más abajo tienes las líneas de ayuda.'] },
  { ruta: 'compania', titulo: 'Body doubling', textos: ['Para hacer algo en compañía. Dices qué vas a hacer, cuánto tiempo y cómo te acompaño:', '«En silencio»: solo cuida el tiempo. «Paso a verte»: cada ciertos minutos te dice una frase. «Conversando»: además pueden hablar mientras lo haces.', 'Si cuesta partir, toca «Proponerme pasos».', 'En «Conversar» hablas sin usar las manos y la charla se va escribiendo en pantalla. No se guarda audio, y solo va al calendario si tocas «Guardar».'] },
  { ruta: 'comunicar', titulo: 'Comunicar', textos: ['Si no quieres o no puedes hablar: escribe y el teléfono lo dice en voz alta, muéstralo en grande o usa el tablero de dibujos.', 'Con «Dilo por mí» escribes la idea y eliges una forma breve, amable o firme.', 'En equipos con dictado, «Lo que me dicen» pasa a texto lo que otra persona habla.'] },
  { ruta: 'ajustes', titulo: 'Ajustes y tus datos', textos: ['Tu diario se guarda cifrado y solo en este equipo. Haz copias de vez en cuando.', 'Puedes guardar una persona de confianza. Si aparece un tema delicado verás botones de ayuda; nada se envía solo.', 'Aquí también cambias la voz, la luz y la accesibilidad, y puedes activar Qwen, una IA para conversar. Es opcional y pesa bastante.'] },
  { ruta: 'hoy', titulo: 'Antes de empezar', textos: ['Neuroespacio acompaña, pero no reemplaza a una persona ni a un profesional.', 'En Chile: *4141, prevención del suicidio, gratis y todo el día. 131, emergencia médica. 600 360 7777, Salud Responde.', 'Más líneas, con chat escrito y lengua de señas, en Respirar y en Ajustes.', 'Usa solo lo que te sirva. No hay una forma correcta.'] },
];

let abierto = false;

export function abrirTutorial(ir) {
  if (abierto) return;
  abierto = true;
  const vista = document.getElementById('vista'), cabecera = document.querySelector('header'), menu = document.getElementById('menu');
  const raiz = document.documentElement;
  let i = 0;
  const d = h('dialog', { id: 'tutorial', 'aria-labelledby': 'tutorial-titulo' });
  // La tarjeta se apoya justo sobre el menú, para que se vea la pestaña de la que se habla.
  const ubicar = () => d.style.setProperty('--abajo', `${Math.round(innerHeight - menu.getBoundingClientRect().top + 8)}px`);

  function pintar() {
    const p = PASOS[i], ultimo = i === PASOS.length - 1;
    ir(p.ruta);
    raiz.dataset.guiando = p.ruta === 'ajustes' ? 'ajustes' : 'menu';
    const titulo = h('h2', { id: 'tutorial-titulo', tabindex: '-1' }, p.titulo);
    d.replaceChildren(
      h('p', { class: 'nota' }, `Paso ${i + 1} de ${PASOS.length}`),
      titulo,
      ...p.textos.map(t => h('p', {}, t)),
      p.accesible ? h('label', { class: 'casilla' },
        h('input', { type: 'checkbox', checked: ajustes.accesible, onchange: ev => { ajustar({ accesible: ev.target.checked }); requestAnimationFrame(ubicar); } }),
        'Activar accesibilidad: letra y botones grandes, más contraste') : '',
      h('div', { class: 'mando' }, h('div', { class: 'fila' },
        i > 0 ? h('button', { onclick: () => { i--; pintar(); } }, 'Atrás') : '',
        h('button', { class: 'fuerte crece', onclick: () => { if (ultimo) return cerrar(); i++; pintar(); } }, ultimo ? 'Listo' : i ? 'Siguiente' : 'Empezar')),
      h('div', { class: 'fila entre' },
        h('button', { class: 'suave', onclick: () => hablar([p.titulo, ...p.textos].join('. '), true) }, 'Escuchar'),
        ultimo ? '' : h('button', { class: 'suave', onclick: () => cerrar() }, 'Saltar'))));
    d.scrollTop = 0;
    ubicar();
    titulo.focus({ preventScroll: true });
  }

  // Se limpia en el mismo toque; el evento «close» cubre el botón atrás de Android.
  let cerrado = false;
  function cerrar() {
    if (cerrado) return;
    cerrado = true;
    d.close();
    abierto = false;
    removeEventListener('resize', ubicar);
    callar();
    vista.inert = cabecera.inert = menu.inert = false;
    delete raiz.dataset.guiando;
    d.remove();
    guardar('tutorial', 1);
    ir('hoy');
  }
  d.addEventListener('close', cerrar);
  document.body.append(d);
  d.show();
  vista.inert = cabecera.inert = menu.inert = true; // mientras dura, solo se usa la tarjeta
  addEventListener('resize', ubicar);
  pintar();
}

export const tutorialSiEsNuevo = ir => { if (!leer('tutorial', 0)) abrirTutorial(ir); };
