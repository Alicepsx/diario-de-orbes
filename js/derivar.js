// Reconoce en lo que se conversa qué guía puede servir. Son palabras clave: funciona aunque Qwen esté apagado y no depende de que acierte.
import { NECESIDADES } from './ejercicios.js';

// En orden de prioridad. El texto llega en minúsculas y sin tildes.
const PISTAS = [
  ['ansiedad', /(ataque|crisis) de (ansiedad|panico)|estoy en panico|me esta dando (algo|ansiedad|panico)|me falta el aire|no puedo respirar|(mucha|tanta) ansiedad|muy ansios/],
  ['crisis', /meltdown|shutdown|\bcrisis\b|colaps|estoy explotando|me descompuse|no puedo parar de llorar/],
  ['dormir', /(no (puedo|logro|consigo)|me cuesta|quiero|necesito) (\w+ )?dormir|no me puedo dormir|insomnio|desvelad/],
  ['desborde', /desbord|sobrecarga|sobrepasad|abrumad|saturad|no doy mas|demasiad[oa]s? (ruido|estimulo)/],
];

export function derivar(texto) {
  const t = texto.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  const id = PISTAS.find(([, r]) => r.test(t))?.[0];
  return NECESIDADES.find(n => n.id === id) || null;
}
// A dónde lleva el botón.
export const rutaDe = n => n.guia ? { guia: n.guia } : { necesidad: n.id, ejercicio: n.ejercicios[0] };
