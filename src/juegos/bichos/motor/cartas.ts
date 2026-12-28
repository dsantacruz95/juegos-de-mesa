// Las cartas. Cada una es un número y su tipo sale de la tabla fija; cuáles entran al mazo lo dice la sala.

export type Color = 'rojo' | 'verde' | 'azul' | 'amarillo' | 'multi' | 'gris';
/** `trueque` es «A ver tus cartas». */
export type Tratamiento =
  | 'contagio'
  | 'ladron'
  | 'trasplante'
  | 'guante'
  | 'error'
  | 'viti'
  | 'burbuja'
  | 'trueque'
  | 'cafecito'
  | 'frasco';
export type Carta =
  | { tipo: 'organo'; color: Color }
  /** `fuerte`: bicho mutante o megamedicina. */
  | { tipo: 'bicho' | 'medicina'; color: Color; fuerte?: true }
  | { tipo: 'tratamiento'; cual: Tratamiento };

declare const visible: unique symbol;
declare const oculta: unique symbol;

/** Carta a la vista de todos o de su dueño. */
export type CartaId = number & { readonly [visible]: true };
/** Carta que nadie más puede ver: mano, mazo y descarte tapado. */
export type Oculta = number & { readonly [oculta]: true };
/** El único paso de oculta a visible. */
export const destapar = (c: Oculta): CartaId => c as number as CartaId;

/** Todas las que existen. */
export const TOTAL_CARTAS = 102;
/** La carta única, que entra al mazo solo si la sala la pide. */
export const VITI = 68 as CartaId;

/** Se elige al crear la sala y no cambia. */
export interface OpcionesDeMazo {
  expansion: boolean;
  viti: boolean;
}

/** Los números que lleva el mazo. Sin Viti ni expansión, los 68 de siempre. */
export const cartasDe = ({ expansion, viti }: OpcionesDeMazo): number[] =>
  Array.from({ length: TOTAL_CARTAS }, (_, id) => id).filter((id) => (id < VITI ? true : id === VITI ? viti : expansion));

/** Cuántas cartas hay de cada color normal y cuántas multicolor. */
const DE_COLOR = [
  { tipo: 'organo', porColor: 5, multi: 1 },
  { tipo: 'bicho', porColor: 4, multi: 1 },
  { tipo: 'medicina', porColor: 4, multi: 4 },
] as const;

/** Las del juego base, en orden; después viene Viti. */
const DE_TRATAMIENTO = [
  ['contagio', 2],
  ['ladron', 3],
  ['trasplante', 3],
  ['guante', 1],
  ['error', 1],
  ['viti', 1],
] as const;
const DE_LA_EXPANSION = [
  ['burbuja', 4],
  ['trueque', 2],
  ['cafecito', 2],
  ['frasco', 4],
] as const;

const COLORES = ['rojo', 'verde', 'azul', 'amarillo'] as const;

const repetir = (veces: number, carta: Carta) => Array<Carta>(veces).fill(Object.freeze(carta));
const tratamientos = (lista: readonly (readonly [Tratamiento, number])[]) =>
  lista.flatMap(([cual, veces]) => repetir(veces, { tipo: 'tratamiento', cual }));

// El orden fija el número de cada carta: lo nuevo va siempre al final.
const TABLA: readonly Carta[] = [
  ...DE_COLOR.flatMap(({ tipo, porColor, multi }) => [
    ...COLORES.flatMap((color) => repetir(porColor, { tipo, color })),
    ...repetir(multi, { tipo, color: 'multi' }),
  ]),
  ...tratamientos(DE_TRATAMIENTO),
  ...([...COLORES, 'gris'] as const).flatMap((color) => repetir(1, { tipo: 'organo', color })),
  ...COLORES.flatMap((color) => repetir(2, { tipo: 'bicho', color, fuerte: true })),
  ...repetir(1, { tipo: 'bicho', color: 'multi', fuerte: true }),
  ...COLORES.flatMap((color) => repetir(1, { tipo: 'medicina', color, fuerte: true })),
  ...repetir(3, { tipo: 'medicina', color: 'multi', fuerte: true }),
  ...tratamientos(DE_LA_EXPANSION),
];

// Si alguien toca las cantidades y la suma cambia, la app no arranca.
if (TABLA.length !== TOTAL_CARTAS) throw new Error(`El mazo tiene ${TABLA.length} cartas y no ${TOTAL_CARTAS}`);

export function cartaDe(id: number): Carta {
  const carta = TABLA[id];
  if (!carta) throw new Error(`No existe la carta ${id}`);
  return carta;
}
