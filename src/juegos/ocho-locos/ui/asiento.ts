// Dónde se sienta cada rival en la mesa ancha y qué tono lleva su foto.
import type { CSSProperties } from 'react';
import { companeroDe } from '../motor';

/** Lejos de los cuatro colores de las cartas, para que no se confundan. */
const TONOS = ['#8d6bff', '#ff7a5c', '#5b8cff', '#c05bff', '#ff6f9f', '#2fbfae', '#b98f5e', '#7d8bb5'];
export const tonoDe = (indice: number) => ({ '--tono': TONOS[indice % TONOS.length] }) as CSSProperties;

/** Centro de cada asiento en % de la mesa, siguiendo las agujas desde mi izquierda. Con un número impar, el de enfrente queda al centro. */
const SITIOS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[50, 11]],
  2: [[30, 11], [70, 11]],
  3: [[9.5, 46], [50, 11], [90.5, 46]],
  4: [[9.5, 46], [33, 11], [67, 11], [90.5, 46]],
  5: [[9.5, 50], [24, 11], [50, 11], [76, 11], [90.5, 50]],
  6: [[9.5, 71], [9.5, 34], [35, 11], [65, 11], [90.5, 34], [90.5, 71]],
  7: [[9.5, 73], [9.5, 37], [27, 11], [50, 11], [73, 11], [90.5, 37], [90.5, 73]],
  8: [[33, 90], [9.5, 73], [9.5, 37], [33, 11], [67, 11], [90.5, 37], [90.5, 73], [67, 90]],
};
export const sitioDe = (i: number, cuantos: number): CSSProperties => {
  const [x, y] = SITIOS[cuantos]![i]!;
  // Con la mesa baja, los de arriba y los de abajo no se salen.
  return { left: `${x}%`, top: `clamp(42px, ${y}%, 100% - 42px)` };
};

/** Los demás en el orden de las agujas, empezando por quien está a mi izquierda. Sin asiento, todos. */
export function rivalesDesde<T extends { id: string }>(puestos: readonly T[], yo: string | null): T[] {
  const mio = puestos.findIndex((p) => p.id === yo);
  return mio < 0 ? [...puestos] : [...puestos.slice(mio + 1), ...puestos.slice(0, mio)];
}

/** Con quién juega cada uno, para marcar a las parejas con la misma figura. */
export const parejaDe = (ids: readonly string[], id: string) => {
  const otro = companeroDe(ids, id);
  return { companero: otro, cual: Math.min(ids.indexOf(id), ids.indexOf(otro)) };
};
