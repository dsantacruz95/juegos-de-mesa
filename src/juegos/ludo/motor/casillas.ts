// Del avance de una ficha a su casilla y de ahí al lugar en el tablero de 15 × 15.
import { BASE, CASILLAS, ENTRE_SALIDAS, ESTRELLA, META, ULTIMA_DEL_RECORRIDO } from './constantes';
import type { Avance, Color } from './tipos';

/** En casillas desde el centro del tablero: x a la derecha, y hacia quien mira. */
export type Punto = readonly [x: number, y: number];

const tramo = (de: Punto, a: Punto): Punto[] => {
  const pasos = Math.max(Math.abs(a[0] - de[0]), Math.abs(a[1] - de[1]));
  const [dx, dy] = [Math.sign(a[0] - de[0]), Math.sign(a[1] - de[1])];
  return Array.from({ length: pasos + 1 }, (_, i) => [de[0] + dx * i, de[1] + dy * i] as const);
};

/** Un cuarto de vuelta en sentido horario: de la casa 0 a la 1. */
export const girar = ([x, y]: Punto, cuartos: number): Punto => {
  let p: Punto = [x, y];
  for (let i = ((cuartos % 4) + 4) % 4; i > 0; i--) p = [-p[1], p[0]];
  return p;
};

/** Las 13 casillas desde la salida del color 0; las demás son las mismas giradas. */
const CUARTO: Punto[] = [...tramo([-1, 6], [-1, 2]), ...tramo([-2, 1], [-7, 1]), [-7, 0], [-7, -1]];
export const RECORRIDO: readonly Punto[] = Array.from({ length: CASILLAS }, (_, i) =>
  girar(CUARTO[i % ENTRE_SALIDAS]!, Math.floor(i / ENTRE_SALIDAS)),
);

/** La casilla compartida de ese avance; null en la base, el pasillo o la meta. */
export const compartida = (color: Color, avance: Avance): number | null =>
  avance < 0 || avance > ULTIMA_DEL_RECORRIDO ? null : (avance + color * ENTRE_SALIDAS) % CASILLAS;

export const esSegura = (casilla: number): boolean => casilla % ENTRE_SALIDAS === 0 || casilla % ENTRE_SALIDAS === ESTRELLA;

const NIDOS: readonly Punto[] = [[-5.65, 3.35], [-3.35, 3.35], [-5.65, 5.65], [-3.35, 5.65]];
const METAS: readonly Punto[] = [[-0.62, 1.2], [0.62, 1.2], [0, 1.24], [0, 0.72]];

/** El centro de la casilla, el nido o el lugar en la meta. */
export function lugarDe(color: Color, ficha: number, avance: Avance): Punto {
  if (avance === BASE) return girar(NIDOS[ficha]!, color);
  if (avance >= META) return girar(METAS[ficha]!, color);
  const casilla = compartida(color, avance);
  return casilla === null ? girar([0, 6 - (avance - ULTIMA_DEL_RECORRIDO - 1)], color) : RECORRIDO[casilla]!;
}

/** Fichas con la misma clave se ven en el mismo sitio. Null en la base y la meta, donde cada una tiene el suyo. */
export function claveDeSitio(color: Color, avance: Avance): string | null {
  if (avance === BASE || avance >= META) return null;
  const casilla = compartida(color, avance);
  return casilla === null ? `p${color}:${avance}` : `c${casilla}`;
}
