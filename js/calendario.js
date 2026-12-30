import { h, diaLocal, fechaLarga, hora, nuevoId } from './util.js';
import { orbe, nombres } from './emociones.js';
import { entradas } from './datos.js';
import { tenir } from './hoy.js';

const TIPOS = { voz: 'Voz', texto: 'Escrita', charla: 'Conversación', compania: 'Body doubling' };
let modo = 'mes';

export function vistaCalendario(ir, { dia } = {}) {
  const todas = entradas();
  const porDia = Map.groupBy ? Map.groupBy(todas, e => diaLocal(e.fecha)) : todas.reduce((m, e) => m.set(diaLocal(e.fecha), [...(m.get(diaLocal(e.fecha)) || []), e]), new Map());
  const hoy = diaLocal(new Date());
  let elegido = diaLocal(dia || new Date());
  let mes = new Date(+elegido.slice(0, 4), elegido.slice(5, 7) - 1, 1);
  // Las conversaciones van aparte: no forman el orbe del día, llevan su propia marca.
  const sinCharlas = d => (porDia.get(d) || []).filter(e => e.tipo !== 'charla');
  const conCharla = d => (porDia.get(d) || []).some(e => e.tipo === 'charla');
  const deDia = d => [...new Set(sinCharlas(d).toReversed().flatMap(e => e.emociones))];

  const abrir = e => e.mensajes && e.tipo === 'charla' ? ir('compania', { entrada: e }) : ir('entrada', { entrada: e, editando: true });
  const tarjeta = (e, conFecha) => h('button', { class: 'entrada' + (e.tipo === 'charla' ? ' conversacion' : ''), onclick: () => abrir(e) },
    orbe(e.emociones),
    h('div', { class: 'crece' },
      h('div', { class: 'nota' }, [e.tipo === 'charla' && '💬', conFecha && fechaLarga(e.fecha), hora(e.fecha), TIPOS[e.tipo]].filter(Boolean).join(' · ')),
      e.emociones.length ? h('strong', {}, nombres(e.emociones)) : '',
      e.texto ? h('p', {}, e.texto) : ''));

  const cuerpo = h('div', { class: 'pila' });

  function pintarMes() {
    tenir(deDia(elegido));
    const huecos = (mes.getDay() + 6) % 7; // semana desde el lunes
    const dias = new Date(mes.getFullYear(), mes.getMonth() + 1, 0).getDate();
    const mover = n => { mes = new Date(mes.getFullYear(), mes.getMonth() + n, 1); pintarMes(); };
    const titulo = mes.toLocaleDateString('es', { month: 'long', year: 'numeric' });
    const delDia = porDia.get(elegido) || [];
    cuerpo.replaceChildren(
      h('div', { class: 'navmes' },
        h('button', { onclick: () => mover(-1), 'aria-label': 'Mes anterior' }, 'Antes'),
        h('h2', { 'aria-live': 'polite' }, titulo[0].toUpperCase() + titulo.slice(1)),
        h('button', { onclick: () => mover(1), 'aria-label': 'Mes siguiente' }, 'Después')),
      h('div', { class: 'mes' },
        ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'].map(d => h('span', {}, d)),
        Array.from({ length: huecos }, () => h('span')),
        Array.from({ length: dias }, (_, i) => {
          const d = diaLocal(new Date(mes.getFullYear(), mes.getMonth(), i + 1)), ids = deDia(d);
          return h('button', {
            class: d === hoy ? 'hoy' : '', 'aria-pressed': String(d === elegido),
            'aria-label': `${fechaLarga(d + 'T12:00')}${ids.length ? ', ' + nombres(ids) : sinCharlas(d).length ? ', con entradas' : ''}${conCharla(d) ? ', con conversación guardada' : ''}`,
            onclick: () => { elegido = d; pintarMes(); }
          }, String(i + 1), sinCharlas(d).length ? orbe(ids) : '', conCharla(d) ? h('span', { class: 'marca-charla', 'aria-hidden': 'true' }, '💬') : '');
        })),
      h('h2', {}, fechaLarga(elegido + 'T12:00')),
      ...delDia.map(e => tarjeta(e)),
      delDia.length ? '' : h('p', { class: 'nota' }, elegido > hoy ? 'Este día aún no llega.' : 'No hay entradas este día, y está bien.'),
      elegido <= hoy ? h('div', {}, h('button', {
        onclick: () => elegido === hoy ? ir('hoy') : ir('entrada', {
          aparte: true, entrada: { id: nuevoId(), fecha: new Date(elegido + 'T12:00').toISOString(), emociones: [], tipo: 'texto', texto: '' }
        })
      }, 'Añadir entrada')) : '');
  }

  function pintarLinea() {
    tenir([]);
    const lista = h('div', { class: 'pila' });
    const llano = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    let tope = 60;
    const filtrar = () => {
      const q = llano(buscar.value.trim());
      const r = todas.filter(e => llano(e.texto + ' ' + nombres(e.emociones)).includes(q));
      lista.replaceChildren(...r.slice(0, tope).map(e => tarjeta(e, true)));
      if (!r.length) lista.append(h('p', { class: 'nota' }, q ? 'Nada coincide con esa búsqueda.' : 'Aquí irán apareciendo tus entradas, de la más reciente a la más antigua.'));
      if (r.length > tope) lista.append(h('button', { onclick: () => { tope += 60; filtrar(); } }, 'Ver más'));
    };
    const buscar = h('input', { type: 'search', id: 'buscar', placeholder: 'Buscar por palabra o emoción', 'aria-label': 'Buscar', oninput: filtrar });
    cuerpo.replaceChildren(buscar, lista);
    filtrar();
  }

  const pestanas = ['mes', 'linea'].map(m => h('button', { onclick: () => { modo = m; pintar(); } }, m === 'mes' ? 'Mes' : 'Cronología'));
  const pintar = () => {
    pestanas.forEach((b, i) => b.setAttribute('aria-pressed', String(modo === ['mes', 'linea'][i])));
    modo === 'mes' ? pintarMes() : pintarLinea();
  };
  pintar();
  return h('div', { class: 'pila' }, h('h1', {}, 'Tus orbes'), h('div', { class: 'opciones seg' }, pestanas), cuerpo);
}
