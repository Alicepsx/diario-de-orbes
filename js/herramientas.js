// Ayudas hechas con textos escritos y reglas fijas, sin IA: funcionan en cualquier teléfono
// y nunca inventan. Siempre proponen; decide la persona.
import { entender } from './entender.js';

// Sin tildes ni mayúsculas, para comparar.
const plano = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// ---------- Pasos pequeños ----------
const PASOS = [
  [/(limpiar|lavar|asear|ordenar).*\bbano\b/, ['Lleva al baño un paño y limpiador', 'Despeja el lavamanos', 'Limpia solo el lavamanos', 'Limpia el inodoro', 'Bota la basura']],
  [/\bcocina\b/, ['Junta lo sucio en un solo lugar', 'Bota la basura que veas', 'Lava solo cinco cosas', 'Pasa un paño a un mesón', 'Mira lo que avanzaste']],
  [/platos|loza/, ['Acércate al lavaplatos', 'Lava primero los vasos', 'Lava cinco cosas más', 'Déjalas a escurrir']],
  [/pieza|dormitorio|habitacion|cuarto|escritorio/, ['Abre la cortina o prende la luz', 'Junta la basura', 'Pon la ropa sucia en un montón', 'Despeja una sola superficie', 'Guarda tres cosas']],
  [/lavar.*ropa|lavadora/, ['Junta la ropa en un canasto', 'Llévala a la lavadora', 'Pon el detergente', 'Aprieta partir', 'Pon una alarma para colgarla']],
  [/(doblar|guardar|ordenar).*ropa/, ['Pon la ropa sobre la cama', 'Saca solo las poleras', 'Dobla tres', 'Guárdalas', 'Sigue con otro tipo de prenda']],
  [/ban(o|ar|arme)\b|ducha/, ['Junta toalla y ropa limpia', 'Llévalas al baño', 'Abre el agua', 'Métete, aunque sea un momento', 'Sécate y vístete']],
  [/medic|doctor|dentista|psicolog|pedir hora/, ['Busca el teléfono o la página', 'Anota qué días puedes', 'Escribe lo que vas a decir', 'Llama o entra a la página', 'Anota la hora en Recordar']],
  [/estudi|prueba|examen|leer|tarea de/, ['Pon el material sobre la mesa', 'Lee solo los títulos', 'Elige una parte corta', 'Estúdiala diez minutos', 'Anota tres ideas con tus palabras']],
  [/correo|mail|mensaje|responder|contestar/, ['Abre el mensaje', 'Léelo una vez', 'Escribe una frase con lo principal', 'Agrega un saludo', 'Envíalo']],
  [/llamar|telefone/, ['Busca el número', 'Anota en una frase para qué llamas', 'Ten a mano tus datos', 'Llama', 'Anota lo que te dijeron']],
  [/pagar|cuenta de (la )?(luz|agua|gas)|arriendo|boleta/, ['Busca la boleta o el monto', 'Abre la app o página donde se paga', 'Revisa el monto', 'Paga', 'Guarda el comprobante']],
  [/curriculum|\bcv\b|postular/, ['Abre un documento', 'Escribe tu nombre y contacto', 'Anota tu último trabajo o estudio', 'Agrega tres cosas que sabes hacer', 'Guárdalo, aunque no esté listo']],
  [/basura/, ['Cierra la bolsa', 'Ponte zapatos', 'Llévala afuera', 'Pon una bolsa nueva']],
  [/compra|supermercado|feria/, ['Anota tres cosas que faltan', 'Toma bolsa, llaves y forma de pago', 'Si hay ruido, lleva audífonos', 'Compra solo la lista']],
  [/almuerzo|\bcena\b|cocinar|comida|desayuno/, ['Elige algo simple', 'Saca los ingredientes', 'Saca la olla o el plato', 'Prepara lo primero', 'Sírvete']],
  [/informe|proyecto|presentacion|entregar/, ['Abre el archivo', 'Escribe el título', 'Anota tres puntos, sin ordenar', 'Desarrolla solo el primero', 'Guarda']],
];
// Devuelve { pasos, conocida }
export function pasosPara(tarea) {
  const t = plano(tarea), hallado = PASOS.find(([r]) => r.test(t));
  return hallado ? { pasos: [...hallado[1]], conocida: true }
    : { pasos: ['Deja a mano lo que necesitas', 'Haz solo el primer movimiento', 'Sigue cinco minutos', 'Elige la siguiente cosa pequeña'], conocida: false };
}

// ---------- Dilo por mí ----------
const DICHOS = [
  [/no (puedo|voy a poder|podre) ir\b|no voy a ir\b|^no voy$|tengo que cancelar/, ['No voy a poder ir.', 'Hola, no voy a poder ir. Gracias por entender.', 'No voy a ir. Por favor, no insistas.']],
  [/mas tiempo|mas plazo/, ['Necesito más tiempo.', 'Hola, necesito un poco más de tiempo. ¿Podemos acordar otro plazo?', 'Necesito más tiempo para hacerlo.']],
  [/no me toque|no quiero que me toque/, ['No me toques, por favor.', 'Prefiero que no me toques. Gracias por respetarlo.', 'No me toques.']],
  [/no entiendo|no entendi|repite|explica(r|me)? otra vez/, ['No entendí. ¿Lo repites?', '¿Me lo puedes explicar otra vez, más despacio? Gracias.', 'Necesito que me lo expliques de otra forma.']],
  [/ruido|volumen|bajar? (la )?musica/, ['¿Puedes bajar el ruido?', 'Hay mucho ruido para mí. ¿Podrías bajarlo, por favor?', 'Necesito que bajes el ruido.']],
  [/no (quiero|puedo) hablar/, ['Ahora no puedo hablar.', 'Ahora no puedo hablar. Te respondo más tarde, gracias por esperar.', 'No voy a hablar ahora.']],
  [/cambiar.*(reunion|hora|dia|fecha)|reprogramar|otro dia/, ['¿Podemos cambiar el día?', 'Hola, ¿podríamos dejarlo para otro día? Gracias.', 'Necesito cambiar la fecha.']],
  [/necesito ayuda|ayudame/, ['Necesito ayuda.', 'Hola, ¿me puedes ayudar, por favor?', 'Necesito ayuda ahora.']],
  [/me dolio|me hirio/, ['Me dolió lo que dijiste.', 'Quiero contarte que me dolió lo que dijiste. ¿Podemos hablarlo?', 'Lo que dijiste me dolió. Necesito que no se repita.']],
  [/necesito (salir|irme)|quiero salir|estar sol[oa]/, ['Necesito salir un momento.', 'Voy a salir un momento para estar mejor. Gracias por entender.', 'Necesito salir ahora.']],
  [/no alcanzo|no puedo con todo|demasiad[oa] (trabajo|cosas)/, ['No alcanzo con todo.', 'No alcanzo a hacer todo. ¿Vemos qué es lo más urgente?', 'No puedo con todo esto. Hay que dejar algo fuera.']],
];
const TONOS = ['Breve', 'Amable', 'Firme'];
// Devuelve [{ tono, texto }]. Las frases preparadas solo se usan con ideas cortas y sin negación delante
// («no necesito ayuda» no puede convertirse en «necesito ayuda»). Si no, se envuelve lo escrito sin cambiarlo.
export function dilo(escrito) {
  const t = escrito.trim().replace(/[.\s]+$/, ''), p = plano(t);
  if (!t) return [];
  const corta = p.split(/\s+/).length <= 7;
  const hallado = corta && DICHOS.find(([r]) => {
    const m = r.exec(p);
    return m && !/\b(no|sin|nunca|tampoco)\s+((quiero|necesito|puedo)\s+)?$/.test(p.slice(0, m.index));
  });
  const frase = t[0].toUpperCase() + t.slice(1);
  const textos = hallado ? hallado[1] : [`${frase}.`, `Hola, quiero decirte algo: ${t}. Gracias por leerme.`, `Necesito que leas esto con atención: ${t}.`];
  const lista = textos.map((texto, i) => ({ tono: TONOS[i], texto }));
  return hallado ? [...lista, { tono: 'Con tus palabras', texto: `${frase}.` }] : lista;
}

// ---------- Ponerle nombre ----------
const PISTAS = {
  calma: /tranquil|en paz|relajad|en calma/g,
  alegria: /feliz|content[oa]|alegr|nos reimos|me rei\b|genial|buen dia|lo logre/g,
  carino: /carin|te quiero|quiero mucho|abrazo|amor/g,
  entusiasmo: /emocionad|entusias|no puedo esperar|muchas ganas/g,
  hiperfoco: /hiperfoc|olvido comer|olvide comer|no pude parar|perdi la nocion|horas sin parar/g,
  tristeza: /triste|\bpena\b|llor|extrano|murio|me siento sol[oa]/g,
  ansiedad: /ansios|ansiedad|nervios|preocup|no dejo de pensar|agobi|angusti/g,
  miedo: /miedo|asustad|terror|salir mal|panico/g,
  enojo: /enoj|rabia|furia|furios|me molest|odio|bronca/g,
  frustracion: /frustr|no funciona|sigue sin|no me sale|\bhart[oa]\b/g,
  sobrecarga: /satur|sobrecarg|colaps|abrumad|mucho ruido|demasiado ruido|mucha gente|mucha luz|demasiad[oa]/g,
  verguenza: /verguenza|ridiculo|quise desaparecer|queria desaparecer|se dieron cuenta|me equivoque/g,
  cansancio: /cansad|cansancio|agotad|con sueno|no he dormido|no dormi|sin energia|me pesa el cuerpo|exhaust/g,
};
// Hasta tres emociones, según las palabras usadas. «No estoy triste» no cuenta.
export function emocionesDe(texto) {
  const p = plano(texto);
  return Object.entries(PISTAS).map(([id, r]) => {
    const n = [...p.matchAll(r)].filter(m => !/\b(no|sin|nada de|ni)\s+((estoy|me siento|siento|tengo|me da)\s+)?((tan|muy|nada)\s+)?$/.test(p.slice(0, m.index))).length;
    return [id, n];
  }).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
}

// ---------- Vaciar la cabeza ----------
const CORTES = /(?:[!?;\n]|\.(?!\d))+|,?\s+(?=(?:y )?(?:tambi[eé]n|adem[aá]s|otra cosa|despu[eé]s|luego)\b)|,?\s+(?=y (?:tengo|hay que|debo|necesito|me |no |estoy|creo ))|,\s*(?=(?:tengo|hay que|debo|necesito|me |no |estoy))|(?<!\bque)\s+(?=(?:tengo que|hay que)\b)/i;
const HACER = /tengo que|hay que|\bdebo\b|necesito|me falta|falta |pagar|llamar|comprar|enviar|mandar|limpiar|ordenar|lavar|estudiar|pedir|responder|contestar|avisar|terminar|entregar|ir a\b|sacar/;
// Devuelve [{ texto, donde: 'fecha' | 'hacer' | 'diario', cuando }]
export function separar(dicho, ahora = new Date()) {
  const partes = dicho.split(CORTES).map(x => x?.trim().replace(/^(y |tambi[eé]n |adem[aá]s |despu[eé]s |luego |otra cosa,? )+/i, '')).filter(x => x && x.length > 2);
  return partes.map(x => {
    const texto = x[0].toUpperCase() + x.slice(1), p = plano(x), e = entender(x, ahora);
    const hacer = HACER.test(p);
    // Con fecha solo se ofrece recordatorio si además es algo por hacer o una cita: «hoy me siento mal» no lo es.
    const cuando = e.fecha > ahora && e.texto && (hacer || e.tipo !== 'otro') ? e : null;
    return { texto, cuando, donde: cuando ? 'fecha' : hacer ? 'hacer' : 'diario' };
  });
}
