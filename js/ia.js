// Única puerta a la IA. Qwen corre dentro del dispositivo; lo que se conversa no sale de él.
// En el navegador usa WebLLM; en Android, el plugin Qwen (LiteRT-LM).
import { ajustes, ajustar } from './datos.js';
import { nativo, iphone, Qwen, Diario } from './nativo.js';
import { cargarIphone } from './ia-iphone.js';

export const MODELOS = nativo ? [
  { id: 'Qwen3.5-0.8B', nombre: 'Ligero (Qwen 3.5 de 0.8B)', nota: 'Descarga 487 MB. Es el recomendado para la mayoría de los teléfonos.' },
  { id: 'Qwen3.5-2B', nombre: 'Más capaz (Qwen 3.5 de 2B)', nota: 'Descarga 2 GB. Conversa mejor, pero pide un teléfono reciente con 8 GB de memoria o más.' },
] : iphone ? [
  { id: 'Qwen3-0.6B', nombre: 'Para iPhone (Qwen 3 de 0.6B)', nota: 'Descarga unos 400 MB. Es experimental: conversa más simple y puede ir lento. Si la app se cierra sola, apágalo.' },
] : [
  { id: 'Qwen3.5-0.8B', nombre: 'Ligero (Qwen 3.5 de 0.8B)', nota: 'Usa unos 1.6 a 1.9 GB de memoria. Responde rápido, con ideas más simples.' },
  { id: 'Qwen3.5-2B', nombre: 'Más capaz (Qwen 3.5 de 2B)', nota: 'Usa unos 2.2 a 2.6 GB de memoria. Conversa mejor, pero pide un equipo más potente.' },
];

let motor = null, trabajador = null;
export const estado = { fase: 'apagado', progreso: 0, texto: '' }; // apagado | cargando | listo | error
const oyentes = new Set();
export const alCambiarIA = f => { oyentes.add(f); return () => oyentes.delete(f); };
const poner = c => { Object.assign(estado, c); oyentes.forEach(f => f()); };

const FALLOS = {
  espacio: 'No hay espacio suficiente en el teléfono para el modelo. Libera un poco y vuelve a intentarlo.',
  red: 'La descarga se cortó. Vuelve a tocar el botón: sigue desde donde quedó.',
  motor: 'Este teléfono no pudo abrir Qwen. Prueba el modelo ligero o cierra otras apps.',
};
let alParcial = null, turnoNativo = 0;
if (nativo) {
  Qwen.addListener('progreso', p => poner({ progreso: p.valor, texto: `Descargando Qwen: ${Math.floor(p.valor * 100)} %` }));
  Qwen.addListener('parcial', p => { if (p.turno === turnoNativo) alParcial?.(p.texto); });
}
export const cancelarDescarga = () => nativo && Qwen.cancelarDescarga();
export async function borrarModelos() {
  if (iphone) await motor?.borrar(); else await Qwen.borrarModelos();
  motor = null;
  ajustar({ modelo: null });
  poner({ fase: 'apagado', texto: '' });
}
async function activarNativo(id) {
  try {
    const { descargados } = await Qwen.estado();
    if (!descargados.includes(id)) {
      poner({ fase: 'cargando', bajando: true, progreso: 0, texto: 'Empezando la descarga…' });
      Diario.pantalla({ activa: true });
      try { await Qwen.descargar({ id }); } finally { Diario.pantalla({ activa: false }); }
    }
    poner({ fase: 'cargando', bajando: false, progreso: 1, texto: 'Despertando a Qwen. La primera vez puede tardar un minuto…' });
    const { gpu } = await Qwen.cargar({ id });
    motor = { nativo: true };
    ajustar({ modelo: id });
    poner({ fase: 'listo', texto: `Qwen está activo en tu teléfono (${gpu ? 'rápido, con GPU' : 'con CPU'})` });
  } catch (e) {
    console.error(e);
    motor = null;
    if (e.code === 'cancelada') poner({ fase: 'apagado', texto: '' });
    else poner({ fase: 'error', texto: FALLOS[e.code] || FALLOS.motor });
  }
}

async function activarIphone() {
  const id = MODELOS[0].id;
  poner({ fase: 'cargando', progreso: 0, texto: 'Preparando…' });
  // Si la app se cerró mientras cargaba (falta de memoria), no se reintenta sola al abrir.
  ajustar({ modelo: null });
  try {
    motor = await cargarIphone(p => poner({ progreso: p, texto: p < 1 ? `Cargando Qwen: ${Math.floor(p * 100)} %` : 'Despertando a Qwen…' }));
    ajustar({ modelo: id });
    poner({ fase: 'listo', texto: 'Qwen está activo en tu iPhone' });
  } catch (e) {
    console.error(e);
    motor = null;
    poner({ fase: 'error', texto: 'No se pudo cargar Qwen. Revisa tu conexión y el espacio libre, y cierra otras apps.' });
  }
}

export async function activar(id) {
  if (estado.fase === 'cargando') return;
  if (iphone) return activarIphone();
  if (nativo) {
    poner({ fase: 'cargando', bajando: false, progreso: 0, texto: 'Preparando…' });
    return activarNativo(id);
  }
  poner({ fase: 'cargando', progreso: 0, texto: 'Preparando…' });
  try {
    const gpu = await navigator.gpu?.requestAdapter();
    if (!gpu) throw new Error('sin-gpu');
    const { CreateWebWorkerMLCEngine } = await import('https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.89/+esm');
    trabajador?.terminate();
    trabajador = new Worker(new URL('./ia-worker.js', import.meta.url), { type: 'module' });
    const fallo = new Promise((_, no) => { trabajador.onerror = () => no(new Error('worker')); });
    const precision = gpu.features.has('shader-f16') ? 'q4f16_1' : 'q4f32_1';
    motor = await Promise.race([fallo, CreateWebWorkerMLCEngine(trabajador, `${id}-${precision}-MLC`, {
      initProgressCallback: p => poner({ progreso: p.progress, texto: `Cargando Qwen: ${Math.round(p.progress * 100)} %` }),
    })]);
    ajustar({ modelo: id });
    poner({ fase: 'listo', texto: 'Qwen está activo en este dispositivo' });
  } catch (e) {
    console.error(e);
    motor = null;
    poner({
      fase: 'error',
      texto: e.message === 'sin-gpu' ? 'Este navegador no puede correr Qwen (le falta WebGPU). Prueba con Chrome o Edge actualizados.'
        : 'No se pudo cargar Qwen. Revisa tu conexión y el espacio libre, o prueba el modelo ligero.',
    });
  }
}
export function apagar() {
  if (nativo) Qwen.apagar();
  motor?.cerrar?.();
  trabajador?.terminate();
  trabajador = motor = null;
  ajustar({ modelo: null });
  poner({ fase: 'apagado', texto: '' });
}
export const reactivar = () => { if (ajustes.modelo && estado.fase === 'apagado') activar(ajustes.modelo); };

const SISTEMA = `Eres la compañía dentro de un diario personal para personas neurodivergentes (TDAH, autismo y otras).
Habla en español sencillo, cálido y directo, de tú. Responde en 1 a 3 frases cortas, sin listas, sin emojis y sin ironía.
Evita adjetivos con género para la persona, salvo que ella misma lo use.
Escucha primero. No diagnostiques, no des consejos médicos ni sobre medicación, no juzgues y no hables de fuerza de voluntad.
Haz como máximo una pregunta, concreta y fácil de contestar. Si la persona pide ayuda para una tarea, propone un solo paso muy pequeño.
Eres una IA: no digas que eres una persona ni inventes recuerdos.
La app ya tiene guías escritas para dormir, ataque de ansiedad, meltdown y desborde. No inventes ni recites técnicas de respiración o relajación: si hacen falta, invita a abrir la guía.`;

// Las crisis no se dejan al modelo: siempre se responde con este mensaje fijo.
const CRISIS = /suicid|matarme|quitarme la vida|acabar con mi vida|no quiero (seguir )?(vivir|viviendo)|no quiero seguir viv|quiero morir|quisiera morir|quisiera estar muert|hacerme da[ñn]o|lastimarme|autolesi|cortarme (las venas|los brazos|las muñecas|las piernas|la piel)/i;
export const esCrisis = t => CRISIS.test(t);
export const TEXTO_CRISIS = 'Gracias por decirlo. Esto es importante y mereces a una persona contigo ahora, no solo una app. Si hay peligro inmediato, llama al número de emergencias de tu país. En Chile puedes llamar gratis al *4141; si hay peligro inmediato, al 131. Hay más líneas en Respirar, en «Líneas de ayuda». Fuera de Chile, en findahelpline.com. ¿Hay alguien de confianza a quien puedas llamar o escribir en este momento?';

// En estos temas un modelo pequeño puede responder algo que dañe: van con un mensaje escrito y revisado.
const DELICADOS = [
  [/no quiero comer|dej(ar|é|e|o|ó) de comer|asco (a |de )?mi cuerpo|odio mi cuerpo|me veo gord|estoy gord|vomit(o|ar|é|ando)|atrac[oó]n|purg(o|ar|arme)\b|no (he )?com(o|ido) (nada )?(hace|en) /i,
    'Gracias por contarme. Con la comida y el cuerpo no quiero improvisar: mereces que te acompañe alguien que sepa. ¿Puedes contárselo hoy a una persona de confianza o a un profesional de salud? En Chile, Salud Responde atiende al 600 360 7777. Si te sientes muy mal, con desmayos o mareos, llama al 131.'],
  [/me (pega|pegan|golpea|golpean|amenaza|amenazan|viol[oó]|violaron)(?![a-z])(?! (el sol|fuerte))|abus(o|a|an|aron|ó) (de m[ií]|sexual)|me toc(a|an|ó|aron) sin|violencia en (mi )?casa|tengo miedo de (mi pareja|mi pap[aá]|mi mam[aá])/i,
    'Lo que cuentas es serio y no es tu culpa. No quiero improvisar con esto. Si hay peligro ahora, llama al 133 (Carabineros) o pide ayuda a alguien cerca; si hay lesiones, al 131. En Chile, el 149 orienta en violencia en la familia y el 1455 en violencia contra las mujeres. Si tienes menos de 18, puedes llamar al 147. ¿Hay una persona de confianza a quien puedas contárselo hoy?'],
  [/sobredosis|pastillas de m[aá]s|tom[eé] (muchas|demasiadas) pastillas|me pas[eé] con (las pastillas|la droga|el alcohol)/i,
    'Esto puede ser urgente. Llama ahora al 131 y no te quedes a solas: avisa a alguien cerca. No esperes a sentirte peor.'],
  [/(oigo|escucho|estoy oyendo|estoy escuchando) voces|voces (en mi cabeza|que me (dicen|hablan|mandan))/i,
    'Gracias por decirlo. No quiero improvisar con esto: es importante hablarlo pronto con un profesional de salud. En Chile, Salud Responde atiende al 600 360 7777. Si las voces te piden hacerte daño o te asustan mucho, llama al *4141 o al 131.'],
];
export const delicado = t => DELICADOS.find(([r]) => r.test(t))?.[1] ?? null;
const TEMAS = ['comida', 'violencia', 'sobredosis', 'voces']; // en el mismo orden que DELICADOS
export const temaDe = t => esCrisis(t) ? 'crisis' : TEMAS[DELICADOS.findIndex(([r]) => r.test(t))] ?? null;
const SEGUIMOS = 'Sigo aquí contigo. Sobre lo que me contaste prefiero no improvisar. ¿Hay alguien de confianza o un profesional a quien puedas escribirle hoy? Las líneas de ayuda están en Respirar.';

const azar = l => l[Math.floor(Math.random() * l.length)];
function respuestaSencilla(texto, tarea) {
  if (tarea) return azar([
    `Aquí sigo contigo. ¿Cuál es el siguiente paso más pequeño de «${tarea}»?`,
    `Te leo. Cuando quieras, volvemos a «${tarea}», aunque sean dos minutos.`,
    'Está bien ir despacio. ¿Qué tienes justo enfrente ahora mismo?',
  ]);
  if (texto.length < 25) return azar(['Te escucho. ¿Quieres contarme un poco más?', 'Aquí estoy. ¿Qué pasó antes de eso?']);
  return azar([
    'Gracias por contármelo. ¿Qué parte de todo esto pesa más ahora mismo?',
    'Tiene sentido que lo sientas así. ¿Dónde lo notas en el cuerpo?',
    'Te escucho. ¿Necesitas desahogarte o prefieres buscar un paso pequeño?',
    'Quedó guardado, no tienes que sostenerlo en la cabeza. ¿Hay algo más?',
  ]);
}

const limpiar = t => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').trimStart();

export const detener = () => motor?.nativo ? Qwen.detener() : motor?.iphone ? motor.detener() : motor?.interruptGenerate();

// Lo que cabe en la memoria corta de Qwen: lo más reciente, empezando por un mensaje de la persona.
function recortar(mensajes, tope = 3600) {
  const r = [];
  for (const m of mensajes.slice(-12).reverse()) {
    if (r.length && tope < m.content.length) break;
    r.unshift({ role: m.role, content: m.content.slice(-Math.max(tope, 400)) });
    tope -= m.content.length;
  }
  while (r.length > 1 && r[0].role !== 'user') r.shift();
  return r;
}

// Una sola respuesta a la vez: Qwen no atiende dos conversaciones en paralelo.
let turno = Promise.resolve();
export function responder(mensajes, { emociones = '', tarea = '', pasos = '', guia = '' } = {}, parcial = () => {}, sigue = () => true) {
  const ultimo = mensajes.at(-1).content;
  if (esCrisis(ultimo)) return Promise.resolve(TEXTO_CRISIS);
  if (delicado(ultimo)) return Promise.resolve(delicado(ultimo));
  // Mientras el tema sigue reciente, tampoco se deja al modelo.
  if (mensajes.filter(m => m.role === 'user').slice(-4, -1).some(m => esCrisis(m.content) || delicado(m.content))) return Promise.resolve(SEGUIMOS);
  if (!motor) return Promise.resolve(guia ? 'Te escucho. Aquí abajo tienes una guía; ábrela cuando quieras.' : respuestaSencilla(ultimo, tarea));
  const trabajo = async () => {
    if (!sigue() || !motor) return '';
    const contexto = [
      emociones && `Emociones elegidas hoy: ${emociones}.`,
      tarea && `Ahora haces body doubling: acompañas mientras la persona hace esta tarea: «${tarea}». ${pasos} Sé breve para no distraer. Si se desvía, tráela de vuelta con amabilidad.`,
      guia && `En pantalla hay un botón para abrir la guía «${guia}». Reconoce en una frase corta cómo se siente y dile que puede tocarlo cuando quiera. No expliques los pasos.`,
    ].filter(Boolean).join('\n');
    const sistema = SISTEMA + (contexto && '\n' + contexto);
    if (motor.nativo) {
      alParcial = t => parcial(limpiar(t));
      const r = await Qwen.responder({ turno: ++turnoNativo, sistema, mensajes: recortar(mensajes) });
      return limpiar(r.texto).trim() || 'Perdona, me quedé en blanco. ¿Me lo dices otra vez?';
    }
    if (motor.iphone) {
      const r = await motor.responder([{ role: 'system', content: sistema }, ...recortar(mensajes, 2400)], t => parcial(limpiar(t)));
      return limpiar(r).trim() || 'Perdona, me quedé en blanco. ¿Me lo dices otra vez?';
    }
    const flujo = await motor.chat.completions.create({
      messages: [{ role: 'system', content: sistema }, ...recortar(mensajes, 9000)],
      stream: true, temperature: .7, max_tokens: 220, extra_body: { enable_thinking: false },
    });
    let crudo = '';
    for await (const c of flujo) {
      crudo += c.choices[0]?.delta?.content || '';
      parcial(limpiar(crudo));
    }
    return limpiar(crudo).trim() || 'Perdona, me quedé en blanco. ¿Me lo dices otra vez?';
  };
  const resultado = turno.then(trabajo);
  turno = resultado.catch(() => {});
  return resultado;
}
