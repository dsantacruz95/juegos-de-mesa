// Cartillas de 25 números por filas, con 0 en el centro. La columna c lleva del 15c+1 al 15c+15.
import { BOLILLAS, CENTRO } from './constantes';
import { casillasDe, TODAS } from './figuras';

export const LETRAS = ['B', 'I', 'N', 'G', 'O'] as const;
const POR_COLUMNA = BOLILLAS / 5;
/** Con azar de verdad basta uno; el tope solo evita un bucle con un azar roto. */
const INTENTOS = 1_000;

export const columnaDe = (numero: number) => Math.floor((numero - 1) / POR_COLUMNA);
export const letraDe = (numero: number) => LETRAS[columnaDe(numero)]!;

export function cartillaValida(numeros: readonly number[]): boolean {
  return (
    numeros.length === 25 &&
    new Set(numeros).size === 25 &&
    numeros.every((n, i) => (i === CENTRO ? n === 0 : Number.isInteger(n) && n >= 1 && n <= BOLILLAS && columnaDe(n) === i % 5))
  );
}

/** Igual en dos cartillas si piden los mismos números, estén en la fila que estén. */
export const claveDe = (numeros: readonly number[], casillas: number) =>
  casillasDe(casillas)
    .reduce((suma, i) => suma | (1n << BigInt(numeros[i]!)), 0n)
    .toString(36);

/** Cada columna sale de un barajado parcial: todas sus combinaciones son igual de probables. */
function sortear(azar: () => number): number[] {
  const numeros = Array<number>(25).fill(0);
  for (let c = 0; c < 5; c++) {
    const quedan = Array.from({ length: POR_COLUMNA }, (_, i) => c * POR_COLUMNA + i + 1);
    for (let f = 0; f < 5; f++) {
      const casilla = f * 5 + c;
      if (casilla !== CENTRO) numeros[casilla] = quedan.splice(Math.floor(azar() * quedan.length), 1)[0]!;
    }
  }
  return numeros;
}

/** Una que no se haya entregado y que no coincida con las vigentes en las casillas pedidas. */
export function nuevaCartilla(
  azar: () => number,
  casillas: number,
  entregadas: readonly string[],
  vigentes: readonly (readonly number[])[],
): number[] {
  const pedidas = new Set(vigentes.map((numeros) => claveDe(numeros, casillas)));
  for (let i = 0; i < INTENTOS; i++) {
    const numeros = sortear(azar);
    if (!pedidas.has(claveDe(numeros, casillas)) && !entregadas.includes(claveDe(numeros, TODAS))) return numeros;
  }
  throw new Error('El azar no da cartillas distintas');
}
