// Guías paso a paso. Cada paso: { t: texto, seg: pausa antes de seguir solo, cuantos: cosas para contar, aire: el orbe respira, lugar: pide el lugar }.
// Aprobadas por RosadaMente; la de dormir es su versión.

export const POR_QUE = [
  'Muchas personas neurodivergentes viven con más ruido, más estímulos y más esfuerzo por adaptarse. A veces el cuerpo se acelera antes de que nos demos cuenta, porque puede costar notar sus señales.',
  'Respirar lento y a propósito es una forma de decirle que puede bajar el ritmo. No arregla todo ni sirve igual a todo el mundo. Si fijarte en el aire te incomoda, aquí también hay formas de calmarte sin pensar en respirar.',
];

// Técnica 5-4-3-2-1: nombrar lo que se percibe ahora. Se puede decir en voz alta, pensar o ir tocando.
const ANSIEDAD = [
  { t: 'Una respiración lenta, sin forzar. Estás aquí.', aire: true },
  { t: 'Nombra 5 cosas que ves.', cuantos: 5 },
  { t: 'Nombra 4 cosas que puedes tocar.', cuantos: 4 },
  { t: 'Nombra 3 cosas que oyes.', cuantos: 3 },
  { t: 'Nombra 2 cosas que hueles. Si no hueles nada, nombra dos olores que te gusten.', cuantos: 2 },
  { t: 'Nombra 1 sabor.', cuantos: 1 },
  { t: 'Otra respiración. Si todavía está muy fuerte, puedes repetirlo.', aire: true },
];

const MELTDOWN = [
  { t: 'Primero, a salvo. Aléjate de lo que pueda dañarte.' },
  { t: 'Menos de todo. Baja la luz, busca silencio, siéntate.' },
  { t: 'Tu cuerpo puede descargar. Balancearte, llorar, apretar algo o moverte está bien.' },
  { t: 'Cuando puedas, respira: entra suave, sale largo. Sin obligación.', aire: true },
  { t: 'Después: agua, abrigo y descanso. Ahora no le debes explicaciones a nadie.' },
];

export const AVISO_CRISIS = 'No puedo hablar ahora. Estoy en una crisis. Por favor, no me toques ni me hagas preguntas. Quédate cerca y baja el ruido.';

const PARTES = [['Pies', 'los pies'], ['Pantorrillas', 'las pantorrillas'], ['Muslos', 'los muslos'], ['Caderas', 'las caderas'], ['Abdomen', 'el abdomen'],
  ['Pecho y espalda', 'el pecho y la espalda'], ['Manos', 'las manos'], ['Brazos', 'los brazos'], ['Hombros', 'los hombros'], ['Cuello', 'el cuello'],
  ['Mandíbula y boca', 'la mandíbula y la boca'], ['Ojos y frente', 'los ojos y la frente'], ['Cabeza', 'toda la cabeza']];

function dormir(lugar) {
  const nombre = lugar?.nombre || 'tu lugar';
  return [
    { t: 'Acuéstate de espalda, sin almohada o con una que te deje en línea recta.', seg: 10 },
    { t: 'Respira con calma y profundo. No fuerces. Solo nota cómo entra el aire y cómo sale.', seg: 30, aire: true },
    { t: 'Cierra los ojos, si quieres. Vamos desde los pies hasta la cabeza: aprieta con suavidad y después suelta mucho. Si un lugar duele, sáltalo.', seg: 6 },
    ...PARTES.flatMap(([titulo, parte]) => [
      { t: `${titulo}. Aprieta suave.`, seg: 4 },
      { t: `Suelta. Deja ${parte} sin fuerza, pesando.`, seg: 9 },
    ]),
    lugar
      ? { t: `Volvemos a ${nombre}. ${lugar.descripcion || ''}`.trim(), seg: 20 }
      : { t: 'Piensa en el lugar más lindo y tranquilo, real o imaginario. Si no ves imágenes, piensa en un sonido o una sensación que te dé calma.', seg: 15 },
    !lugar && { t: 'Descríbelo y ponle un nombre, para volver siempre ahí.', seg: 90, lugar: true },
    { t: 'Ahora respira más lento y más profundo, con mucha calma, mientras vas entrando en ese lugar.', seg: 35, aire: true },
    { t: 'Estás ahí. No hay nada que hacer. Nota lo que te rodea.', seg: 45, aire: true },
    { t: 'Cada vez que sueltas el aire, te quedas un poco más.', seg: 70, aire: true },
    { t: 'Puedes quedarte aquí todo el tiempo que quieras. Si te duermes, está bien.', seg: 90, aire: true },
  ].filter(Boolean);
}

export const GUIAS = {
  dormir: { nombre: 'Para dormir', sola: true, pasos: dormir },
  ansiedad: { nombre: 'Ataque de ansiedad', pasos: () => ANSIEDAD, nota: 'Si el dolor de pecho o la falta de aire son nuevos o muy fuertes, pide ayuda médica.' },
  meltdown: { nombre: 'Salir de un meltdown', pasos: () => MELTDOWN, mostrar: true },
};
