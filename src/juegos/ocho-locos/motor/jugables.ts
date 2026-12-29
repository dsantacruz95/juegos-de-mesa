// Qué carta se puede jugar. Lo usan el motor para validar y la pantalla para encender la mano.
import { cartaDe, castigoDe, colorDe, type CartaId, type Color } from './cartas';

/** Lo que se ve de la mesa y hace falta para decidir. */
export interface Mesa {
  arriba: CartaId;
  color: Color;
  castigo: number;
}

export function sirve(carta: CartaId, { arriba, color, castigo }: Mesa): boolean {
  // Ante un castigo solo se responde con otro igual o mayor. Si no se acumula, nunca queda pendiente.
  if (castigo > 0) return castigoDe(carta) >= castigoDe(arriba);
  const suyo = colorDe(carta);
  if (suyo === null || suyo === color) return true;
  const [mia, otra] = [cartaDe(carta), cartaDe(arriba)];
  return mia.tipo === otra.tipo && (mia.tipo !== 'numero' || mia.valor === (otra as typeof mia).valor);
}

/** Tras robar, solo la robada. */
export const jugables = (mano: readonly CartaId[], mesa: Mesa, robada: CartaId | null): CartaId[] =>
  mano.filter((c) => (robada === null || c === robada) && sirve(c, mesa));

/** La mano en orden: por color, luego por número y al final los 8 locos. Sale igual del número de carta. */
export const ordenar = (mano: readonly CartaId[]): CartaId[] => [...mano].sort((a, b) => a - b);
