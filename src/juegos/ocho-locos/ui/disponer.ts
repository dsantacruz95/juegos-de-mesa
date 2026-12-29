// Cómo entra una mano en el celular: la carta más grande que deje un dedo (44 px) sobre cada una.

export const TOQUE = 44;
const PROPORCION = 1.4;
/** Lo que debe verse de una carta tapada por la fila de abajo: el número y su símbolo. */
const ASOMA = 0.42;
const MAXIMO = 92;
const MINIMO = 56;
const MAX_FILAS = 3;
const SEPARACION = 6;

export interface Disposicion {
  carta: number;
  columnas: number;
  /** De una carta a la siguiente. */
  paso: number;
  /** De una fila a la siguiente. */
  fila: number;
  /** No cabe: se desplaza hacia los lados. */
  desplaza: boolean;
}

const filaDe = (carta: number) => Math.max(TOQUE, Math.round(carta * PROPORCION * ASOMA));
const altoDe = (carta: number, filas: number) => carta * PROPORCION + filaDe(carta) * (filas - 1);

export function disponer(cuantas: number, ancho: number, alto: number): Disposicion {
  // Al ganar la mano queda vacía: sin columnas las medidas darían NaN.
  if (cuantas === 0) return { carta: 0, columnas: 1, paso: 0, fila: 0, desplaza: false };
  let mejor: Disposicion | null = null;
  for (let filas = 1; filas <= MAX_FILAS; filas++) {
    const columnas = Math.ceil(cuantas / filas);
    for (let carta = MAXIMO; carta >= MINIMO; carta--) {
      const paso = columnas > 1 ? Math.min(carta + SEPARACION, (ancho - carta) / (columnas - 1)) : 0;
      if ((columnas > 1 && paso < TOQUE) || altoDe(carta, filas) > alto) continue;
      if (!mejor || carta > mejor.carta) mejor = { carta, columnas, paso, fila: filaDe(carta), desplaza: false };
      break;
    }
  }
  if (mejor) return mejor;
  // La más grande que quepa a lo alto con todas las filas.
  let filas = MAX_FILAS;
  while (filas > 1 && altoDe(MINIMO, filas) > alto) filas--;
  let carta = MAXIMO;
  while (carta > MINIMO && altoDe(carta, filas) > alto) carta--;
  return { carta, columnas: Math.ceil(cuantas / filas), paso: TOQUE, fila: filaDe(carta), desplaza: true };
}
