// Las 68 cartas. Una carta es un número de 0 a 67; su tipo sale de la tabla fija.

export type Color = 'rojo' | 'verde' | 'azul' | 'amarillo' | 'multi';
export type Tratamiento = 'contagio' | 'ladron' | 'trasplante' | 'guante' | 'error';
export type Carta =
  | { tipo: 'organo' | 'bicho' | 'medicina'; color: Color }
  | { tipo: 'tratamiento'; cual: Tratamiento };

declare const visible: unique symbol;
declare const oculta: unique symbol;

/** Carta a la vista de todos o de su dueño. */
export type CartaId = number & { readonly [visible]: true };
/** Carta que nadie más puede ver: mano, mazo y descarte tapado. */
export type Oculta = number & { readonly [oculta]: true };
/** El único paso de oculta a visible. */
export const destapar = (c: Oculta): CartaId => c as number as CartaId;

export const TOTAL_CARTAS = 68;

/** Cuántas cartas hay de cada color normal y cuántas multicolor. */
const DE_COLOR = [
  { tipo: 'organo', porColor: 5, multi: 1 },
  { tipo: 'bicho', porColor: 4, multi: 1 },
  { tipo: 'medicina', porColor: 4, multi: 4 },
] as const;

const DE_TRATAMIENTO: Record<Tratamiento, number> = { contagio: 2, ladron: 3, trasplante: 3, guante: 1, error: 1 };

const repetir = (veces: number, carta: Carta) => Array<Carta>(veces).fill(Object.freeze(carta));

const TABLA: readonly Carta[] = [
  ...DE_COLOR.flatMap(({ tipo, porColor, multi }) => [
    ...(['rojo', 'verde', 'azul', 'amarillo'] as const).flatMap((color) => repetir(porColor, { tipo, color })),
    ...repetir(multi, { tipo, color: 'multi' }),
  ]),
  ...(Object.keys(DE_TRATAMIENTO) as Tratamiento[]).flatMap((cual) =>
    repetir(DE_TRATAMIENTO[cual], { tipo: 'tratamiento', cual }),
  ),
];

// Si alguien toca las cantidades y la suma cambia, la app no arranca.
if (TABLA.length !== TOTAL_CARTAS) throw new Error(`El mazo tiene ${TABLA.length} cartas y no ${TOTAL_CARTAS}`);

export function cartaDe(id: number): Carta {
  const carta = TABLA[id];
  if (!carta) throw new Error(`No existe la carta ${id}`);
  return carta;
}
