// Las fichas en el aire: se tocó la casilla y quien dirige aún no contesta. Nada de esto viaja.
import { useEffect, useRef, useState } from 'react';
import { CASTIGOS_MS } from '../motor/constantes';
import { bit, tiene } from '../motor/figuras';
import type { MesaBingo } from './Sala';

/** Sin respuesta en este tiempo, la ficha se retira sin castigo. */
const ESPERA_MS = 5_000;

export interface Marcas {
  pendientes: number;
  /** Segundos de castigo que faltan; 0 si se puede tocar. */
  castigo: number;
  tocar(casilla: number): void;
}

export function useMarcas(mesa: MesaBingo): Marcas {
  const { partida, mia } = mesa.estado;
  const [tocadas, poner] = useState(0);
  const enAire = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const soltar = () => {
    for (const reloj of enAire.current.values()) clearTimeout(reloj);
    enAire.current.clear();
    poner(0);
  };
  useEffect(() => mesa.alNegado(soltar), [mesa.alNegado]);
  // Un error, otra partida u otra cartilla: lo que estaba en el aire se retira.
  useEffect(() => soltar, [partida?.id, partida?.fase, mia?.cartilla.id, mia?.castigo?.errores]);

  const resta = mia?.castigo && partida?.fase === 'jugando' ? mia.castigo.hasta - mesa.tiempo() : 0;
  const [, latir] = useState(0);
  useEffect(() => {
    if (resta <= 0) return;
    const id = setTimeout(() => latir((n) => n + 1), Math.min(250, resta));
    return () => clearTimeout(id);
  });
  // Recién entrado, la hora del anfitrión aún no se estima: nunca se muestra más de lo que dura ese castigo.
  const dura = CASTIGOS_MS[Math.min(mia?.castigo?.errores ?? 1, CASTIGOS_MS.length) - 1]!;
  const castigo = resta > 0 ? Math.ceil(Math.min(resta, dura) / 1000) : 0;

  return {
    pendientes: tocadas & ~(mia?.marcas ?? 0),
    castigo,
    tocar(casilla) {
      if (!mia || partida?.fase !== 'jugando' || castigo || tiene(mia.marcas | tocadas, casilla)) return;
      poner((antes) => antes | bit(casilla));
      enAire.current.set(
        casilla,
        setTimeout(() => poner((antes) => antes & ~bit(casilla)), ESPERA_MS),
      );
      mesa.marcar(partida.id, mia.cartilla.numeros[casilla]!);
    },
  };
}
