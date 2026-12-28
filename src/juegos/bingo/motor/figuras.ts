// Las casillas pedidas son un número de 25 bits: el bit i es la casilla i. El centro nunca se pide.
import { CENTRO, MIN_CASILLAS } from './constantes';

export const bit = (casilla: number) => 1 << casilla;
export const TODAS = (2 ** 25 - 1) & ~bit(CENTRO);
export const tiene = (casillas: number, casilla: number) => (casillas & bit(casilla)) !== 0;
export const casillasDe = (casillas: number) => Array.from({ length: 25 }, (_, i) => i).filter((i) => tiene(casillas, i));
export const completa = (marcas: number, casillas: number) => (marcas & casillas) === casillas;

const dibujo = (filas: string) =>
  [...filas.replaceAll(' ', '')].reduce((suma, c, i) => (c === '#' && i !== CENTRO ? suma | bit(i) : suma), 0);

export const FIGURAS = {
  full: dibujo('##### ##### ##.## ##### #####'),
  l: dibujo('#.... #.... #.... #.... #####'),
  o: dibujo('.###. #...# #...# #...# .###.'),
  r: dibujo('####. #...# ####. #..#. #...#'),
  t: dibujo('##### ..#.. ..#.. ..#.. ..#..'),
  x: dibujo('#...# .#.#. ..#.. .#.#. #...#'),
  cruz: dibujo('..#.. ..#.. ##### ..#.. ..#..'),
  h: dibujo('#...# #...# ##### #...# #...#'),
  u: dibujo('#...# #...# #...# #...# .###.'),
  c: dibujo('.#### #.... #.... #.... .####'),
  z: dibujo('##### ...#. ..#.. .#... #####'),
  marco: dibujo('##### #...# #...# #...# #####'),
  esquinas: dibujo('#...# ..... ..... ..... #...#'),
} as const;

export type IdFigura = keyof typeof FIGURAS | 'libre';
export const IDS_FIGURA = [...Object.keys(FIGURAS), 'libre'] as IdFigura[];

export interface Objetivo {
  figura: IdFigura;
  casillas: number;
}

export const objetivoDe = (figura: keyof typeof FIGURAS): Objetivo => ({ figura, casillas: FIGURAS[figura] });

export function objetivoValido({ figura, casillas }: Objetivo): boolean {
  if (figura !== 'libre') return FIGURAS[figura] === casillas;
  return Number.isInteger(casillas) && (casillas & ~TODAS) === 0 && casillasDe(casillas).length >= MIN_CASILLAS;
}
