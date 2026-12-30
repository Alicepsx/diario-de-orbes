import { h, toast, avisar } from './util.js';
import { ajustes, ajustar, exportar, importar, guardar, limpiarCopias } from './datos.js';
import { programar, COMPANIA, RECORDATORIOS } from './avisos.js';
import { olvidarSesion } from './compania.js';
import { MODELOS, activar, apagar, estado, alCambiarIA, cancelarDescarga, borrarModelos } from './ia.js';
import { hablar, dictado } from './voz.js';
import { vozPrecisa, olvidarFalloDeVoz } from './voz-local.js';
import { nativo, iphone } from './nativo.js';
import { escrito } from './datos.js';
import { tenir } from './hoy.js';
import { abrirTutorial } from './tutorial.js';
import { listaAyuda } from './ayuda.js';
import { formContacto } from './alerta.js';
import { reprogramar } from './recordar.js';

const lista = (titulo, id, opciones, valor, alCambiar) => h('label', { class: 'campo' }, titulo,
  h('select', { id, onchange: ev => alCambiar(ev.target.value) }, opciones.map(([v, t]) => h('option', { value: v, selected: String(v) === String(valor) }, t))));
const casilla = (titulo, id, valor, alCambiar) => h('label', { class: 'casilla' },
  h('input', { type: 'checkbox', id, checked: valor, onchange: ev => alCambiar(ev.target.checked) }), titulo);

export function vistaAjustes(ir) {
  tenir([]);
  let modelo = ajustes.modelo || MODELOS[0].id;
  const ia = h('div', { class: 'pila' });
  let fase = null, bajando = false;
  const pintarIA = () => {
    const barra = ia.querySelector('progress');
    if (fase === 'cargando' && estado.fase === 'cargando' && barra && bajando === !!estado.bajando) { barra.value = estado.progreso; ia.querySelector('p').textContent = estado.texto; return; }
    fase = estado.fase; bajando = !!estado.bajando;
    if (fase === 'cargando') ia.replaceChildren(h('p', {}, estado.texto),
      h('progress', { max: 1, value: nativo && !bajando ? null : estado.progreso, 'aria-label': 'Progreso de carga' }),
      bajando ? h('p', { class: 'nota' }, 'Deja la app abierta. Si se corta, sigue desde donde quedó.') : '',
      bajando ? h('div', {}, h('button', { onclick: cancelarDescarga }, 'Pausar descarga')) : '');
    else if (fase === 'listo') ia.replaceChildren(h('p', {}, estado.texto), h('div', { class: 'fila' }, h('button', { onclick: apagar }, 'Apagar Qwen'),
      (nativo || iphone) && h('button', { class: 'suave', onclick: borrarModelos }, 'Borrarlo del teléfono')));
    else {
      const nota = h('p', { class: 'nota' }, MODELOS.find(m => m.id === modelo).nota);
      ia.replaceChildren(
        fase === 'error' ? h('p', { role: 'alert' }, estado.texto) : '',
        lista('Tamaño', 'modelo', MODELOS.map(m => [m.id, m.nombre]), modelo, v => { modelo = v; nota.textContent = MODELOS.find(m => m.id === v).nota; }),
        nota,
        h('p', { class: 'nota' }, 'La primera vez descarga el modelo, que es pesado: mejor con wifi. Después lo carga desde tu equipo.'),
        h('div', {}, h('button', { class: 'fuerte', onclick: () => activar(modelo) }, 'Descargar y activar')));
    }
  };
  const soltar = alCambiarIA(pintarIA);
  pintarIA();

  const archivo = h('input', {
    type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      const f = archivo.files[0];
      if (!f) return;
      try { toast(`Copia restaurada: ${importar(await f.text())} entradas`); reprogramar(); } catch { toast('Ese archivo no se pudo restaurar.'); }
      archivo.value = '';
    }
  });
  const el = h('div', { class: 'pila' },
    h('h1', {}, 'Ajustes'),
    h('div', {}, h('button', { onclick: () => abrirTutorial(ir) }, 'Ver el tutorial')),
    h('section', { class: 'panel' }, h('h2', {}, 'Conversar con Qwen'), h('p', { class: 'nota' }, 'Es una IA pequeña que corre en tu equipo. Puede equivocarse y no reemplaza a un profesional.'), ia),
    h('section', { class: 'panel' }, h('h2', {}, 'Voz'),
      casilla('Leer las respuestas en voz alta', 'voz', ajustes.voz, v => ajustar({ voz: v })),
      h('p', { class: 'nota' }, 'Se prefieren las voces que funcionan sin internet. Si no hay ninguna en español, el proveedor de la voz podría recibir el texto que se lee.'),
      lista('Velocidad', 'velocidad', [[.8, 'Lenta'], [1, 'Normal'], [1.2, 'Rápida']], ajustes.velocidad, v => { ajustar({ velocidad: +v }); hablar('Así sueno ahora.', true); }),
      iphone && casilla('Entender mejor lo que digo', 'voz-precisa', vozPrecisa(), v => { olvidarFalloDeVoz(); ajustar({ vozPrecisa: v }); }),
      iphone && h('p', { class: 'nota' }, 'Usa un modelo de voz más grande: se equivoca menos, descarga unos 240 MB y tarda más en escribir. Si la app se cierra sola, apágalo.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Accesibilidad'),
      casilla('Activar accesibilidad', 'accesible', ajustes.accesible, v => ajustar({ accesible: v })),
      h('p', { class: 'nota' }, 'De una vez: texto más grande, más contraste, botones más grandes, marcas ✓ en lo elegido, avisos que se ven y vibran, y poder escribir en las conversaciones.')),
    h('section', { class: 'panel' }, h('h2', {}, 'Persona de confianza'),
      h('p', { class: 'nota' }, 'Si aparece un tema delicado, podrás llamarle o escribirle con un toque. Nada se envía solo. Pregúntale antes si quiere serlo.'),
      formContacto()),
    h('section', { class: 'panel' }, h('h2', {}, 'Pantalla'),
      casilla('Dejar los orbes quietos', 'quieto', ajustes.quieto, v => ajustar({ quieto: v })),
      lista('Tamaño del texto', 'escala', [[1, 'Normal'], [1.15, 'Grande'], [1.3, 'Muy grande']], ajustes.escala, v => ajustar({ escala: +v })),
      lista('Luz', 'tema', [['auto', 'Como el dispositivo'], ['claro', 'Clara'], ['oscuro', 'Oscura']], ajustes.tema, v => ajustar({ tema: v }))),
    h('section', { class: 'panel' }, h('h2', {}, 'Tus datos'),
      h('p', { class: 'nota' }, nativo
        ? 'El diario se guarda cifrado y solo en este teléfono. Si desinstalas la app, se pierde: haz copias. La copia no va cifrada, guárdala en un lugar seguro. '
          + (dictado.local ? 'El dictado se hace dentro de tu teléfono.' : 'Según tu teléfono, el dictado puede enviar el audio a su servicio de voz (suele ser Google) para convertirlo en texto.')
        : 'El diario se guarda cifrado y solo en este dispositivo. Si borras los datos del navegador o quitas la app de la pantalla de inicio, se pierde: haz copias. La copia no va cifrada, guárdala en un lugar seguro. '
          + (iphone ? 'El dictado se hace dentro de tu teléfono.' : 'El dictado de Chrome puede enviar el audio a Google para convertirlo en texto.')),
      nativo && casilla('Mostrar lo que escribí en los avisos', 'avisos-texto', ajustes.avisosConTexto, v => { ajustar({ avisosConTexto: v }); reprogramar(true); }),
      nativo && h('p', { class: 'nota' }, 'Apagado, el aviso solo dice que tienes algo anotado. Encendido, lo que escribiste puede verse en la pantalla bloqueada y queda guardado sin cifrar para poder avisarte.'),
      h('div', { class: 'fila' }, h('button', { onclick: exportar }, 'Guardar copia'), h('button', { onclick: () => archivo.click() }, 'Restaurar copia'), archivo),
      h('button', {
        class: 'suave', onclick: async () => {
          const i = await avisar('¿Borrar todo el diario?', `Se borran todas las entradas, recordatorios, sesiones, frases, palabras, tu persona de confianza y tu lugar tranquilo de este ${nativo ? 'teléfono' : 'navegador'}. No se puede deshacer.`, ['No borrar', 'Borrar todo']);
          if (i !== 1) return;
          olvidarSesion();
          for (const clave of ['entradas', 'borrador', 'recordatorios', 'hechos', 'frases', 'palabras', 'lugar', 'vaciado', 'contacto']) guardar(clave, null);
          await Promise.all([programar(COMPANIA, [], true), programar(RECORDATORIOS, [], true), limpiarCopias()]); // también los avisos ya puestos o mostrados
          await escrito();
          location.reload();
        }
      }, 'Borrar todo el diario')),
    h('section', { class: 'panel' }, h('h2', {}, 'Si estás en crisis'), listaAyuda()));
  return { el, cerrar: soltar };
}
