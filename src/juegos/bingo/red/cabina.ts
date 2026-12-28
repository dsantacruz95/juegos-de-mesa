// Lo que solo ve quien canta. No forma parte de ninguna vista ni de ningún mensaje.
import type { EstadoBingo } from '../motor';

export interface Cabina {
  /** En orden de salida. */
  salidas: readonly number[];
  cola: { canto: number; jugadorId: string; numeros: readonly number[]; marcas: number }[];
  /** Desde cuándo se puede sacar otra. */
  sacarDesde: number;
}

/** Copia: quien la muestra no puede tocar el estado. */
export function cabinaDe({ partida, privado }: EstadoBingo): Cabina {
  return {
    salidas: [...privado.salidas],
    cola: (partida?.cantos ?? []).map(({ id, jugadorId }) => {
      const { cartilla, marcas } = privado.puestos[jugadorId]!;
      return { canto: id, jugadorId, numeros: [...cartilla.numeros], marcas };
    }),
    sacarDesde: privado.sacarDesde,
  };
}
