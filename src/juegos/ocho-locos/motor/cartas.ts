// Las 104 cartas. Cada una es un número fijo y su tipo sale de la tabla.

export const COLORES = ['fucsia', 'cian', 'lima', 'ambar'] as const;
export type Color = (typeof COLORES)[number];
/** No hay 8 de color: todo 8 es loco. */
export const NUMEROS = [0, 1, 2, 3, 4, 5, 6, 7, 9] as const;
export type Numero = (typeof NUMEROS)[number];

export type Carta =
  | { tipo: 'numero'; color: Color; valor: Numero }
  | { tipo: 'mas2' | 'salta' | 'vuelta'; color: Color }
  /** `loco4` es el 8 loco +4. */
  | { tipo: 'loco' | 'loco4' };

declare const visible: unique symbol;
declare const oculta: unique symbol;

/** Carta a la vista de todos o de su dueño. */
export type CartaId = number & { readonly [visible]: true };
/** Carta que nadie más puede ver: mano, mazo y la recién robada. */
export type Oculta = number & { readonly [oculta]: true };
/** El único paso de oculta a visible. */
export const destapar = (c: Oculta): CartaId => c as number as CartaId;

const dos = (carta: Carta): Carta[] => [Object.freeze(carta), Object.freeze(carta)];

/**
 * El orden fija el número de cada carta y no cambia.
 * Por color, 24 seguidas: 0–17 números (dos de cada uno), 18–19 +2, 20–21 salta, 22–23 vuelta.
 * 96–99, 8 loco; 100–103, 8 loco +4.
 */
const TABLA: readonly Carta[] = [
  ...COLORES.flatMap((color) => [
    ...NUMEROS.flatMap((valor) => dos({ tipo: 'numero', color, valor })),
    ...(['mas2', 'salta', 'vuelta'] as const).flatMap((tipo) => dos({ tipo, color })),
  ]),
  ...(['loco', 'loco4'] as const).flatMap((tipo) => [...dos({ tipo }), ...dos({ tipo })]),
];
export const TOTAL_CARTAS = TABLA.length;

export const cartaDe = (id: CartaId | Oculta): Carta => TABLA[id]!;
/** Null en los 8 locos: su color lo dice la mesa. */
export const colorDe = (id: CartaId): Color | null => {
  const carta = cartaDe(id);
  return 'color' in carta ? carta.color : null;
};
export const esLoca = (id: CartaId) => colorDe(id) === null;
/** Lo que suma al castigo. */
export const castigoDe = (id: CartaId): 0 | 2 | 4 => {
  const { tipo } = cartaDe(id);
  return tipo === 'mas2' ? 2 : tipo === 'loco4' ? 4 : 0;
};
