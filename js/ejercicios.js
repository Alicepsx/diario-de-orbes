// Ejercicios de la pestaña Respirar. Para añadir uno: agrégalo a EJERCICIOS y pon su id en la necesidad que corresponda.
//
// fases: qué se hace, en orden, y vuelta a empezar.
//   di    palabra que aparece junto al orbe
//   seg   cuántos segundos dura
//   a     tamaño del orbe al terminar la fase (0 = chico, 1 = grande)
//   fin   (opcional) segundos que llega a durar: el ritmo cambia de a poco durante `minutos`
// mueve: 'lados' hace que el orbe se deslice en vez de crecer.
// minutos: con `fin`, lo que tarda en llegar al ritmo final.
// sinAire: true si no se guía la respiración.
// origen: 'base' = ritmos suaves de partida. Los de RosadaMente irán con origen: 'rosadamente'.
export const EJERCICIOS = {
  lento: {
    nombre: 'Cada vez más lento', origen: 'base', minutos: 6, nota: 'Parte a un ritmo normal y se alarga de a poco.',
    fases: [{ di: 'Entra el aire', seg: 3, fin: 4, a: 1 }, { di: 'Sale el aire', seg: 4, fin: 7, a: 0 }],
  },
  parejo: {
    nombre: 'Ritmo suave', origen: 'base', nota: 'Entra y sale sin esfuerzo.',
    fases: [{ di: 'Entra el aire', seg: 3, a: 1 }, { di: 'Sale el aire', seg: 5, a: 0 }],
  },
  soltar: {
    nombre: 'Soltar largo', origen: 'base', nota: 'Entrada corta, salida larga.',
    fases: [{ di: 'Entra el aire', seg: 3, a: 1 }, { di: 'Suelta', seg: 6, a: 0 }],
  },
  doble: {
    nombre: 'Doble entrada', origen: 'base', nota: 'Entra, un poquito más, y suelta como un suspiro.',
    fases: [{ di: 'Entra el aire', seg: 2.5, a: .75 }, { di: 'Un poquito más', seg: 1.2, a: 1 }, { di: 'Suelta', seg: 6.5, a: 0 }],
  },
  mirada: {
    nombre: 'Seguir el orbe con la mirada', origen: 'base', sinAire: true, mueve: 'lados', nota: 'No hay que respirar de ninguna forma especial.',
    fases: [{ di: 'Sigue el orbe', seg: 4, a: 1 }, { di: 'Sigue el orbe', seg: 4, a: 0 }],
  },
  manos: {
    nombre: 'Presionar las manos', origen: 'base', sinAire: true, nota: 'Junta las manos, aprieta suave y suelta.',
    fases: [{ di: 'Aprieta suave', seg: 5, a: 1 }, { di: 'Suelta', seg: 6, a: 0 }],
  },
};

// guia: abre una guía paso a paso (ver guias.js). Si no, parte el primer ejercicio de la lista.
export const NECESIDADES = [
  { id: 'dormir', nombre: 'Quiero dormir', nota: 'Te guía una voz: el cuerpo, de los pies a la cabeza, y tu lugar tranquilo.', color: '#4d6bff', guia: 'dormir', ejercicios: ['lento', 'parejo', 'mirada', 'manos'], apagar: 10 },
  { id: 'ansiedad', nombre: 'Tengo un ataque de ansiedad', nota: 'Nombrar lo que ves, tocas, oyes, hueles y saboreas.', color: '#a8e63d', guia: 'ansiedad' },
  { id: 'crisis', nombre: 'Meltdown o crisis', nota: 'Pasos cortos. No tienes que hacer nada bien.', color: '#c56bf0', guia: 'meltdown' },
  { id: 'desborde', nombre: 'Estoy por desbordarme', nota: 'Para soltar un poco de presión.', color: '#ff5fb4', ejercicios: ['soltar', 'doble', 'manos', 'mirada'] },
];
export const SIN_AIRE = ['mirada', 'manos'];
export const PAUSA_OPCIONAL = 2; // segundos con el aire dentro, solo si la persona lo activa
