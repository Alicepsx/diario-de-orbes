// Entiende frases como «la luz, el 15 de cada mes» o «dentista mañana a las 3 y media».
// Son reglas fijas, no la IA: una fecha inventada sería peor que preguntar. Siempre se confirma antes de guardar.
const NUMEROS = { un: 1, una: 1, uno: 1, primero: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24, veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29, treinta: 30, 'treinta y uno': 31 };
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const N = `(\\d{1,2}|${Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join('|')})`;
const D = `(${DIAS.join('|')})`, M = `(${MESES.join('|')}|setiembre)`;
const num = x => NUMEROS[x] ?? +x;
const re = t => new RegExp(t);

const TILDES = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ñ: 'n' };
const plano = t => t.toLowerCase().replace(/[áéíóúüñ]/g, c => TILDES[c]); // mismo largo que el original

const CITA = /\b(cita|hora con|hora al|medic[oa]|doctora?|dentista|psicolog[oa]|psiquiatra|terapia|control|examen|reunion|junta|entrevista|clase|vuelo|cumpleanos)\b/;
const CUENTA = /\b(pag[ao]r?|pagos?|cuentas?|luz|agua|gas|internet|wifi|celular|telefono|gastos? comun(es)?|arriendo|alquiler|renta|dividendo|hipoteca|tarjeta|credito|cuota|seguro|suscripcion|colegiatura|contribuciones|impuestos?|patente)\b/;
export const tipoDe = t => { const p = plano(t); return CITA.test(p) ? 'cita' : CUENTA.test(p) && !/\b(tomar|beber|regar)\b/.test(p) ? 'cuenta' : 'otro'; };

export const ultimoDia = (a, m) => new Date(a, m + 1, 0).getDate();
const enMes = (a, m, dia) => new Date(a, m, Math.min(dia, ultimoDia(a, m)));

// Devuelve { texto, tipo, fecha: Date|null, repite, dia, conHora }
export function entender(dicho, ahora = new Date()) {
  let o = dicho.normalize('NFC').replace(/\s+/g, ' ').trim(), t = plano(o);
  const tipo = tipoDe(o);
  const tomar = r => {
    const m = r.exec(t);
    if (m) { o = o.slice(0, m.index) + ' ' + o.slice(m.index + m[0].length); t = t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length); }
    return m;
  };
  let m, repite = 'no', dia = null, semana = null, hora = null, min = 0, fecha = null;
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const mas = n => new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n);

  tomar(/^(por favor,? )?(recuerdame|acuerdame|hazme acordar|recordar|no olvidar|que no se me olvide)( de| que)?\b/);

  // Hora
  if (m = tomar(re(`\\b(?:(?:tipo|como) )?a las? ${N}\\b(?:[:.](\\d{2})| y (media|cuarto|${N.slice(1, -1)}))?\\b(?: (?:hrs?|horas|en punto)\\b)?(?: ?(am|pm|a\\. ?m\\.|p\\. ?m\\.)(?!\\w)| (?:de|en|por) la (manana|tarde|noche)\\b)?`))) {
    hora = num(m[1]);
    min = m[2] ? +m[2] : m[3] === 'media' ? 30 : m[3] === 'cuarto' ? 15 : m[3] ? num(m[3]) : 0;
    const parte = m[4]?.[0] === 'p' || ['tarde', 'noche'].includes(m[5]) ? 'pm' : m[4] || m[5] ? 'am' : '';
    if (parte === 'pm' && hora < 12) hora += 12;
    else if ((parte === 'am' || m[5] === 'noche') && hora === 12) hora = 0;
    else if (!parte && hora >= 1 && hora < 8) hora += 12; // «a las 3» casi siempre es de la tarde; se confirma en pantalla
    if (hora > 23 || min > 59) { hora = null; min = 0; }
  } else if (m = tomar(/\b(\d{1,2})(?:[:.](\d{2}))? ?([ap])\.? ?m\b\.?/)) {
    hora = +m[1] % 12 + (m[3] === 'p' ? 12 : 0); min = +m[2] || 0;
  } else if (tomar(/\b(al?|el) medio ?dia\b/)) hora = 12;
  else if (m = tomar(/\b(?:en|por|de) la (manana|tarde|noche)\b/)) hora = { manana: 9, tarde: 15, noche: 20 }[m[1]];
  else if (m = tomar(/\besta (tarde|noche)\b/)) { hora = m[1] === 'tarde' ? 15 : 20; fecha = hoy; }

  // Repetición
  if (m = tomar(re(`\\b(?:cada|todos los) ${D}s?\\b`))) { repite = 'semana'; semana = DIAS.indexOf(m[1]); }
  else if (tomar(/(\bde )?\b(cada mes|todos los meses|mensual(mente)?)\b/)) repite = 'mes';
  else if (tomar(/\b(cada semana|todas las semanas|semanal(mente)?)\b/)) repite = 'semana';
  else if (tomar(/(\bde )?\b(cada ano|todos los anos|anual(mente)?)\b/)) repite = 'ano';
  else if (tomar(/\b(cada dia|todos los dias|diariamente)\b/)) repite = 'dia';

  // Fecha
  if (m = tomar(re(`\\ben (?:${N}|(media)) (minutos?|horas?)\\b`))) {
    const f = new Date(+ahora + (m[2] ? .5 : num(m[1])) * (m[3][0] === 'm' ? 6e4 : 36e5));
    fecha = new Date(f.getFullYear(), f.getMonth(), f.getDate()); hora = f.getHours(); min = f.getMinutes();
  } else if (tomar(/\bpasado manana\b/)) fecha = mas(2);
  else if (tomar(/\bmanana\b/)) fecha = mas(1);
  else if (tomar(/\bhoy( dia)?\b/)) fecha = hoy;
  else if (m = tomar(re(`\\b(?:en|dentro de) ${N} (dia|semana|mes)(?:es|s)?\\b`))) {
    const n = num(m[1]);
    fecha = m[2] === 'mes' ? enMes(hoy.getFullYear(), hoy.getMonth() + n, hoy.getDate()) : mas(m[2] === 'dia' ? n : n * 7);
  } else if ((m = tomar(re(`\\b(?:el |del )?(?:${D} )?(?:dia )?${N} de ${M}\\b(?: del? (\\d{4}))?`))) || (m = tomar(/\b(?:el |del )?()(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b/))) {
    const mes = isNaN(m[3]) ? MESES.indexOf(m[3].replace('setiembre', 'septiembre')) : m[3] - 1, d = num(m[2]);
    if (mes >= 0 && mes < 12 && d >= 1 && d <= 31) {
      const a = m[4] ? +m[4] + (m[4].length === 2 ? 2000 : 0) : hoy.getFullYear();
      fecha = enMes(a, mes, d); dia = d;
      if (!m[4] && fecha < hoy) fecha = enMes(a + 1, mes, d);
    }
  } else if (tomar(/\b(?:a |el )?(?:fin|fines|ultimo dia) de(?:l)? mes\b/)) dia = 31;
  else if (m = tomar(re(`\\b(?:(?:el|los|del|cada) dia|el|los|del|dia|cada) ${N}\\b`))) { const d = num(m[1]); if (d >= 1 && d <= 31) dia = d; }
  else if (m = tomar(re(`\\b(?:(?:el|este) )?(?:proximo )?${D}(?: proximo| que viene)?\\b`))) semana = DIAS.indexOf(m[1]);

  // Una cuenta con solo el día («la luz el 15») casi siempre es de todos los meses; se ve y se cambia en la ficha.
  if (tipo === 'cuenta' && repite === 'no' && dia && !fecha) repite = 'mes';

  const conHora = hora != null;
  if (!conHora) hora = 10;
  const poner = f => { const r = new Date(f); r.setHours(hora, min, 0, 0); return r; };
  if (!fecha && dia) {
    fecha = enMes(hoy.getFullYear(), hoy.getMonth(), dia);
    if (poner(fecha) <= ahora) fecha = enMes(hoy.getFullYear(), hoy.getMonth() + 1, dia);
  } else if (!fecha && semana != null) {
    fecha = mas((semana - hoy.getDay() + 7) % 7);
    if (poner(fecha) <= ahora) fecha = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + 7);
  } else if (!fecha && (conHora || repite === 'dia')) fecha = poner(hoy) > ahora ? hoy : mas(1);
  if (fecha) fecha = poner(fecha);

  tomar(/\b(que )?(se )?venc(e|en|imiento)\b/);
  let texto = o.replace(/\s+/g, ' ').trim(), antes;
  do { antes = texto; texto = texto.replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').replace(/\s(de|del|el|la|los|a|al|para|en|y|que|cada)$/i, '').replace(/^(que|y)\s/i, '').replace(/\s+([,.;])/g, '$1'); } while (texto !== antes);
  texto = texto && texto[0].toUpperCase() + texto.slice(1);
  return { texto, tipo, fecha, repite, dia: dia ?? fecha?.getDate() ?? null, conHora };
}
