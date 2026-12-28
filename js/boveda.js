// Diario cifrado dentro del navegador: AES-GCM con una llave que no se puede exportar, guardada en IndexedDB.
// Misma forma que el plugin Diario de Android: leerTodo() y guardar({ clave, valor }).
const abrir = () => new Promise((si, no) => {
  const r = indexedDB.open('diario-de-orbes', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('b');
  r.onsuccess = () => si(r.result);
  r.onerror = () => no(r.error);
});
let db, llave, cola = Promise.resolve();
const pedir = (modo, f) => new Promise((si, no) => {
  const t = db.transaction('b', modo), r = f(t.objectStore('b'));
  t.oncomplete = () => si(r.result);
  t.onerror = t.onabort = () => no(t.error);
});
const cifrar = async texto => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, datos: await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, new TextEncoder().encode(texto)) };
};
const poner = async (clave, texto) => {
  if (texto == null) return pedir('readwrite', s => s.delete(clave));
  const caja = await cifrar(texto);
  return pedir('readwrite', s => s.put(caja, clave));
};

export async function leerTodo() {
  db = await abrir();
  llave = await pedir('readonly', s => s.get('llave'));
  if (!llave) {
    llave = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await pedir('readwrite', s => s.add(llave, 'llave'));
  }
  const datos = {};
  for (const clave of await pedir('readonly', s => s.getAllKeys())) {
    if (clave === 'llave') continue;
    const { iv, datos: d } = await pedir('readonly', s => s.get(clave));
    datos[clave] = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, llave, d));
  }
  // Lo guardado antes sin cifrar se muda aquí; solo se borra lo viejo cuando ya quedó escrito.
  for (const k of Object.keys(localStorage).filter(k => k.startsWith('diario.'))) {
    const clave = k.slice(7);
    if (!(clave in datos)) { datos[clave] = localStorage.getItem(k); await poner(clave, datos[clave]); }
    localStorage.removeItem(k);
  }
  return { datos };
}

export const guardar = ({ clave, valor }) => {
  const turno = cola.then(() => poner(clave, valor));
  cola = turno.catch(() => {});
  return turno;
};
