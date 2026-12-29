import type { Color } from '../motor';

/** Dónde se para una ficha dentro de su casilla, desde el centro, y a qué tamaño. */
export interface Sitio {
  x: number;
  z: number;
  escala: number;
}

/**
 * Hasta cuatro, cada una a la vista. Con más (solo pasa en salidas y estrellas), un grupo por color: la primera
 * delante y las demás asomando detrás, así se cuenta cuántas hay de cada quien.
 */
export function reparto(i: number, colores: readonly Color[]): Sitio {
  const total = colores.length;
  if (total <= 1) return { x: 0, z: 0, escala: 1.12 };
  if (total === 2) return { x: i ? 0.25 : -0.25, z: 0, escala: 0.84 };
  if (total <= 4) return { ...enRueda(i, total, 0.27, 0.24), escala: 0.68 };
  const grupos = [...new Set(colores)];
  const mio = colores[i]!;
  const detras = colores.slice(0, i).filter((c) => c === mio).length;
  const { x, z } = grupos.length === 1 ? { x: 0, z: 0.2 } : enRueda(grupos.indexOf(mio), grupos.length, 0.3, 0.2);
  return { x: x + detras * 0.03, z: z + 0.12 - detras * 0.17, escala: 0.62 };
}

function enRueda(i: number, total: number, rx: number, rz: number) {
  const giro = (i * 2 * Math.PI) / total + (total === 4 ? Math.PI / 4 : total === 2 ? 0 : Math.PI / 2);
  return { x: Math.cos(giro) * rx, z: -Math.sin(giro) * rz };
}
