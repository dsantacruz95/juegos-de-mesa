// Lo que se lanza viaja como un emote: 40 + objeto × 4 + color de destino. Las caras y frases van de 0 a 39.
import { OBJETOS, type Objeto } from '../escena/listaDeObjetos';
import type { Color } from '../motor';

const PRIMERO = 40;

export const codigoDe = (objeto: Objeto, a: Color) => PRIMERO + objeto * 4 + a;

/** Null con un número que no es de un objeto conocido. */
export function leerCodigo(n: number): { objeto: Objeto; a: Color } | null {
  const i = n - PRIMERO;
  if (!Number.isInteger(i) || i < 0 || i >= OBJETOS.length * 4) return null;
  return { objeto: Math.floor(i / 4) as Objeto, a: (i % 4) as Color };
}
