import { h, toast, nuevoId, diaLocal } from './util.js';
import { orbe, companero, nombres, selector } from './emociones.js';
import { ajustes, entradas, guardarEntrada, borrarEntrada } from './datos.js';
import { dictar, cancelarDictado, hablar, callar } from './voz.js';
import { responder, detener, estado, alCambiarIA, esCrisis, temaDe } from './ia.js';
import { tarjetaAlerta } from './alerta.js';
import { derivar, rutaDe } from './derivar.js';
import { tenir, borrador } from './hoy.js';

// Conversación reutilizable. Devuelve { el, cerrar }.
// soloFluida: parte Conversar de Body doubling, únicamente manos libres. Sin ella (body doubling) también se puede escribir.
export function charla({ mensajes, contexto, alCambiar, saludo, soloFluida = false, abrir }) {
  let vivo = true, ocupado = false, fluida = false, control = null;
  const globos = h('div', { class: 'globos', 'aria-live': 'polite' });
  const globo = (rol, t) => { const g = h('div', { class: 'globo' + (rol === 'user' ? ' yo' : '') }, t); globos.append(g); return g; };
  const bajar = () => { const m = globos.closest('main'); if (m) m.scrollTop = m.scrollHeight; };
  if (!mensajes.length) globo('assistant', saludo);
  mensajes.forEach(m => globo(m.role, m.content));

  // Si lo que se dijo calza con una guía, aparece un botón para abrirla. Ante riesgo de vida solo va el mensaje de ayuda.
  // Ante un tema delicado queda a la vista una tarjeta con botones de ayuda.
  let alerta = null;
  const alertar = t => {
    const tema = t && temaDe(t);
    if (!tema) return;
    alerta?.remove();
    alerta = tarjetaAlerta(tema);
    globos.append(alerta);
  };
  let boton = null;
  const ofrecer = t => {
    boton?.remove(); boton = null;
    const n = t && !esCrisis(t) ? derivar(t) : null;
    if (n && abrir) { boton = h('button', { class: 'fuerte', onclick: () => abrir('respirar', rutaDe(n)) }, `Abrir: ${n.nombre}`); globos.append(boton); }
    return n;
  };
  ofrecer(mensajes.findLast(m => m.role === 'user')?.content);
  alertar(mensajes.filter(m => m.role === 'user').slice(-4).findLast(m => temaDe(m.content))?.content);

  const ayuda = h('p', { class: 'nota', 'aria-live': 'polite' });
  const campo = h('textarea', {
    rows: 1, id: 'mensaje', 'aria-label': 'Mensaje', placeholder: 'Escribe aquí',
    onkeydown: ev => { if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); enviar(campo.value); } }
  });
  const enviarB = h('button', { onclick: () => enviar(campo.value) }, 'Enviar');
  const micro = h('button', { class: 'fuerte crece', onclick: () => control ? control.parar() : escuchar() });
  const fluidaB = h('button', { class: soloFluida ? 'fuerte fluida' : 'crece', onclick: () => ponerFluida(!fluida) });

  // Lo que se va oyendo se ve en un globo, y no se pierde si la charla se corta a media frase.
  let oyendo = null;
  const mostrarOido = t => {
    if (!soloFluida || fluida || t) campo.value = t; // no borra lo que se está escribiendo
    if (!soloFluida) return;
    if (t && !oyendo) { oyendo = globo('user', t); oyendo.classList.add('oyendo'); }
    if (oyendo) { if (t) oyendo.textContent = t; else { oyendo.remove(); oyendo = null; } }
    bajar();
  };
  const guardarPendiente = () => {
    const t = campo.value.trim();
    mostrarOido('');
    if (!soloFluida || !t) return;
    globo('user', t);
    mensajes.push({ role: 'user', content: t });
    alCambiar();
    alertar(t);
  };

  const pintar = () => {
    if (soloFluida) {
      fluidaB.textContent = fluida ? 'Terminar la charla' : mensajes.length ? 'Seguir conversando' : 'Empezar a conversar';
      fluidaB.classList.toggle('activo', fluida);
      document.getElementById('vista').classList.toggle('charlando', fluida); // esconde lo que distrae
      if (fluida) ayuda.textContent = control ? 'Te escucho. Habla con pausas naturales.' : ocupado ? 'Pensando…' : 'Te contesto…';
      return;
    }
    micro.textContent = control ? 'Listo, enviar' : 'Hablar';
    micro.classList.toggle('activo', !!control);
    micro.hidden = fluida;
    micro.disabled = enviarB.disabled = ocupado;
    fluidaB.textContent = fluida ? 'Terminar charla fluida' : 'Charla fluida';
    fluidaB.classList.toggle('fuerte', fluida);
  };
  const ponerFluida = v => {
    fluida = v;
    ayuda.textContent = v ? 'Habla con pausas naturales. Yo contesto y vuelvo a escuchar.' : '';
    if (v) { if (!ocupado && !control) escuchar(); }
    else { cancelarDictado(); control = null; callar(); guardarPendiente(); }
    pintar();
  };

  function escuchar() {
    if (!vivo) return;
    control = dictar({
      silencio: fluida ? 1800 : 0,
      parcial: mostrarOido,
      fin: t => { control = null; pintar(); if (t) enviar(t); else if (fluida) escuchar(); },
      error: m => { control = null; fluida = false; if (soloFluida) guardarPendiente(); ayuda.textContent = m; pintar(); },
    });
    pintar();
  }

  async function enviar(t) {
    t = t.trim();
    if (!t || ocupado) return;
    cancelarDictado(); control = null;
    callar();
    if (campo.value.trim() === t) campo.value = ''; // lo enviado no se queda en el cuadro ni se guarda dos veces
    ocupado = true; mostrarOido(''); pintar();
    globo('user', t);
    mensajes.push({ role: 'user', content: t });
    alCambiar();
    const g = globo('assistant', '…');
    const guia = ofrecer(t);
    alertar(t);
    bajar();
    let r;
    try {
      r = await responder(mensajes, { ...contexto(), guia: guia?.nombre }, p => { if (vivo && p) { g.textContent = p; } }, () => vivo);
    } catch (e) {
      console.error(e);
      if (vivo) { g.remove(); ayuda.textContent = 'Qwen no pudo contestar. Tu mensaje sí quedó guardado.'; ocupado = false; fluida = false; pintar(); }
      return;
    }
    if (!vivo) return;
    g.textContent = r;
    mensajes.push({ role: 'assistant', content: r });
    alCambiar();
    ocupado = false; pintar(); bajar();
    if (!soloFluida || fluida) await hablar(r, fluida);
    if (vivo && fluida && !ocupado && !control) escuchar();
  }

  const motor = h('p', { class: 'nota' });
  const pintarMotor = () => {
    motor.textContent = estado.fase === 'listo' ? 'Qwen, en tu dispositivo'
      : estado.fase === 'cargando' ? estado.texto + ' Mientras tanto uso frases preparadas.'
      : 'Qwen está apagado: uso frases preparadas. Actívalo en Ajustes para conversar de verdad.';
  };
  const soltar = alCambiarIA(pintarMotor);
  pintarMotor();
  pintar();
  return {
    el: h('div', { class: 'charla' }, motor, globos,
      // En Conversar se suma la escritura al activar accesibilidad, para quien no puede o no quiere hablar.
      h('div', { class: 'redactar' }, ayuda,
        (!soloFluida || ajustes.accesible) && h('div', { class: 'fila' }, campo, enviarB),
        soloFluida ? fluidaB : h('div', { class: 'fila' }, micro, fluidaB))),
    cerrar() {
      if (!vivo) return;
      vivo = false; fluida = false; soltar(); document.getElementById('vista').classList.remove('charlando'); cancelarDictado(); callar();
      guardarPendiente();
      if (ocupado) detener();
    },
  };
}

// La charla hereda la emoción de hoy: la que está elegida o la de la última entrada del día.
function emocionesDeHoy() {
  const b = borrador().emociones;
  if (b.length) return [...b];
  const hoy = diaLocal(new Date());
  return [...(entradas().find(x => diaLocal(x.fecha) === hoy && x.emociones.length)?.emociones || [])];
}

let ultima = null; // la conversación sigue ahí al cambiar de sección
export function vistaConversar(ir, { entrada, nueva } = {}) {
  if (entrada) ultima = structuredClone(entrada);
  else if (nueva || !ultima?.fecha || diaLocal(ultima.fecha) !== diaLocal(new Date())) {
    ultima = { id: nuevoId(), fecha: null, emociones: emocionesDeHoy(), tipo: 'charla', texto: '', mensajes: [] };
  }
  const e = ultima;
  const hueco = h('div');
  const pintarOrbe = () => { hueco.replaceChildren(orbe(e.emociones)); tenir(e.emociones); };
  pintarOrbe();
  const guardada = () => entradas().some(x => x.id === e.id);
  const c = charla({
    soloFluida: true,
    abrir: ir,
    mensajes: e.mensajes,
    saludo: e.emociones.length ? `Veo ${nombres(e.emociones).toLowerCase()} en tu orbe. ¿Quieres contarme?` : 'Hola. ¿Qué traes en la cabeza?',
    contexto: () => ({ emociones: nombres(e.emociones) }),
    alCambiar: () => {
      e.fecha ||= new Date().toISOString();
      e.texto = e.mensajes.filter(m => m.role === 'user').map(m => m.content).join('\n');
      if (guardada()) guardarEntrada(e);
      pintarGestion();
    },
  });
  const guardarB = h('button', { onclick: () => { guardarEntrada(e); pintarGestion(); toast('Guardada en el calendario como conversación'); } }, 'Guardar en el calendario');
  const otraB = h('button', { class: 'suave', onclick: () => ir('compania', { nueva: true }) }, 'Empezar otra');
  const borrarB = h('button', {
    class: 'suave', onclick: () => {
      c.cerrar(); // antes de copiar: así no vuelve a guardarse al salir
      const copia = structuredClone(e);
      ultima = null;
      borrarEntrada(copia.id);
      ir('calendario', { dia: copia.fecha });
      toast('Conversación borrada', 'Deshacer', () => { guardarEntrada(copia); ir('calendario', { dia: copia.fecha }); });
    }
  }, 'Borrar del calendario');
  const gestion = [guardarB, otraB, borrarB];
  const pintarGestion = () => {
    guardarB.hidden = !e.fecha || guardada();
    otraB.hidden = !e.fecha;
    borrarB.hidden = !guardada();
  };
  pintarGestion();
  const el = h('div', { class: 'pila' },
    h('div', { class: 'fila' }, hueco, h('h1', { class: 'crece' }, 'Conversemos')),
    h('div', { class: 'extra' },
      h('p', { class: 'nota' }, 'Se va escribiendo mientras hablamos. No se guarda audio, y solo va a tu calendario si tocas «Guardar».'),
      gestion),
    h('details', { class: 'extra' }, h('summary', {}, 'Emoción de esta charla'),
      h('div', { class: 'pila' }, selector(e.emociones, () => { pintarOrbe(); if (guardada()) guardarEntrada(e); }))),
    !e.mensajes.length && h('button', { class: 'invita extra', onclick: () => ir('compania', { modo: 'hacer' }) }, companero(),
      h('span', {}, h('strong', {}, '¿Tienes algo que hacer?'), 'Conversemos mientras lo haces. Eso es body doubling.')),
    c.el);
  return { el, cerrar: c.cerrar };
}
