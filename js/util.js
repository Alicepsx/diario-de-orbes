// Crea elementos. El texto siempre entra como texto, nunca como HTML.
export function h(tag, props = {}, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat().filter(x => x != null && x !== false));
  return el;
}

let tToast;
export function toast(texto, accion, alPulsar) {
  const t = document.getElementById('toast');
  clearTimeout(tToast);
  const cerrar = () => t.replaceChildren();
  t.replaceChildren(texto);
  if (accion) t.append(h('button', { onclick: () => { cerrar(); alPulsar(); } }, accion));
  tToast = setTimeout(cerrar, accion ? 9000 : 3500);
}

// Muestra un aviso grande y devuelve el índice del botón elegido (-1 si se cierra).
// Los avisos que llegan a la vez esperan su turno.
let cola = Promise.resolve();
export function avisar(titulo, texto, botones) {
  const turno = cola.then(() => new Promise(listo => {
    const d = document.getElementById('aviso');
    let elegido = -1;
    d.replaceChildren(
      h('h2', { id: 'aviso-titulo' }, titulo),
      texto ? h('p', {}, texto) : '',
      h('div', { class: 'fila' }, botones.map((b, i) =>
        h('button', { class: i ? '' : 'fuerte', onclick: () => { elegido = i; d.close(); } }, b))));
    d.addEventListener('close', () => listo(elegido), { once: true });
    d.showModal();
  }));
  cola = turno;
  return turno;
}

export const diaLocal = f => {
  const d = new Date(f);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const fechaLarga = f => {
  const s = new Date(f).toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' });
  return s[0].toUpperCase() + s.slice(1);
};
export const hora = f => new Date(f).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' });
export const nuevoId = () => crypto.randomUUID();

// Entrega un archivo: hoja de compartir en el teléfono, descarga en el computador.
export async function entregar(nombre, texto, tipo) {
  const archivo = new File([texto], nombre, { type: tipo });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] })) {
    try { await navigator.share({ files: [archivo] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// Campanita suave, sin archivos de sonido.
let audio;
// iPhone solo deja sonar y hablar si la primera vez fue al tocar la pantalla.
export function despertarSonido() {
  document.addEventListener('pointerdown', () => {
    audio ??= new AudioContext();
    audio.resume();
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
  }, { once: true });
}
export function campana() {
  const r = document.documentElement;
  if (r.hasAttribute('data-destello')) {
    navigator.vibrate?.([250, 120, 250]);
    r.classList.add('destello');
    setTimeout(() => r.classList.remove('destello'), 2500); // un solo aviso quieto, sin parpadeos
  }
  try {
    audio ??= new AudioContext();
    audio.resume();
    [528, 660].forEach((hz, i) => {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .28;
      o.frequency.value = hz;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(.12, t + .04);
      g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + 1.2);
    });
  } catch { /* sin audio disponible */ }
}
