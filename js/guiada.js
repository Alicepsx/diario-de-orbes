// Pantalla de una guía: una sola frase a la vez, poca luz y «Parar» siempre a la vista.
import { h } from './util.js';
import { ajustes, leer, guardar } from './datos.js';
import { orbe } from './emociones.js';
import { hablar, callar } from './voz.js';
import { campoVoz, sostenerPantalla } from './compania.js';
import { GUIAS, AVISO_CRISIS } from './guias.js';

export function sesionGuiada(ir, id) {
  const g = GUIAS[id], raiz = document.documentElement;
  const pasos = g.pasos(leer('lugar', null));
  const conVoz = !!g.sola && ajustes.respVoz;
  let i = 0, turno = 0, reloj = null, vivo = true;

  const bola = orbe([], 'grande'), texto = h('p', { class: 'texto', 'aria-live': conVoz ? 'off' : 'polite' }), extra = h('div', { class: 'pila' });
  const siguienteB = h('button', { class: 'parar' });
  const aviso = h('dialog', { class: 'enorme', 'aria-label': 'Mensaje para mostrar' },
    h('p', {}, AVISO_CRISIS), h('div', { class: 'fila' }, h('button', { onclick: () => aviso.close() }, 'Cerrar')));

  const terminar = () => { turno++; clearTimeout(reloj); callar(); sostenerPantalla(false); };

  function pintar() {
    const p = pasos[i], mio = ++turno, ultimo = i === pasos.length - 1;
    clearTimeout(reloj); callar();
    texto.textContent = p.t;
    bola.classList.toggle('aire', !!p.aire && !ajustes.quieto);
    extra.replaceChildren();
    siguienteB.textContent = ultimo ? 'Terminar' : 'Siguiente';
    if (p.cuantos) extra.append(h('div', { class: 'cuentas', role: 'group', 'aria-label': 'Toca una por cada cosa que nombres' },
      Array.from({ length: p.cuantos }, (_, k) => h('button', { 'aria-pressed': 'false', 'aria-label': `Cosa ${k + 1}`, onclick: ev => ev.currentTarget.setAttribute('aria-pressed', ev.currentTarget.getAttribute('aria-pressed') !== 'true') }, String(k + 1)))));
    let guardarLugar = null, escribiendo = () => false;
    if (p.lugar) {
      const desc = campoVoz({ id: 'lugar-desc', placeholder: 'Cómo es', 'aria-label': 'Describe tu lugar' });
      const nom = campoVoz({ id: 'lugar-nombre', placeholder: 'Su nombre', 'aria-label': 'Nombre de tu lugar' });
      extra.append(desc.el, nom.el);
      escribiendo = () => extra.contains(document.activeElement);
      guardarLugar = () => {
        const nombre = nom.campo.value.trim(), descripcion = desc.campo.value.trim();
        if (nombre || descripcion) guardar('lugar', { nombre: nombre || 'tu lugar', descripcion });
      };
    }
    siguienteB.onclick = () => { guardarLugar?.(); avanzar(); };
    if (!g.sola) return;
    // La de dormir sigue sola: primero habla (si hay voz) y luego deja un silencio.
    const esperar = () => {
      if (mio !== turno || !vivo) return;
      reloj = setTimeout(() => {
        if (escribiendo()) return esperar();
        guardarLugar?.();
        if (ultimo) { terminar(); el.classList.add('apagada'); texto.textContent = ''; return; }
        avanzar();
      }, p.seg * 1000);
    };
    (conVoz ? hablar(p.t, true) : Promise.resolve()).then(esperar);
  }
  function avanzar() {
    if (i === pasos.length - 1) return ir('respirar');
    i++; pintar();
  }

  const el = h('div', { class: 'guia' },
    h('p', { class: 'nota' }, g.nombre),
    h('div', { class: 'centro' }, bola, texto, extra),
    h('div', { class: 'pie' },
      siguienteB,
      g.mostrar && h('button', { onclick: () => aviso.showModal() }, 'No puedo hablar ahora'),
      h('button', { class: 'suave', onclick: () => ir('respirar') }, 'Parar'),
      g.nota && h('p', { class: 'nota' }, g.nota)),
    aviso);
  raiz.dataset.respira = id === 'ansiedad' ? 'libre' : id === 'meltdown' ? 'crisis' : 'dormir';
  sostenerPantalla(true);
  pintar();

  // Al salir de la app se calla; al volver repite el paso.
  const visible = () => {
    if (el.classList.contains('apagada')) return;
    if (document.hidden) { turno++; clearTimeout(reloj); callar(); }
    else if (g.sola && !pasos[i].lugar) pintar();
  };
  document.addEventListener('visibilitychange', visible);

  return {
    el, cerrar() {
      vivo = false;
      document.removeEventListener('visibilitychange', visible);
      terminar();
      delete raiz.dataset.respira;
    }
  };
}
