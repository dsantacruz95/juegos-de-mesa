// El puente con los emotes: lo que llega se vuelve un vuelo en el tablero y un golpe en la placa.
import { useEffect, useRef, useState } from 'react';
import type { Lanzado } from '../escena/tipos';
import { VUELO_MS, type Objeto } from '../escena/listaDeObjetos';
import type { Color, Puesto } from '../motor';
import * as sonido from '../ui/sonido';
import { reloj } from '../ui/useGuion';
import { leerCodigo } from './codigo';

/** Lo que queda a la vista el golpe en la placa. */
const GOLPE_MS = 1_400;

export interface Golpe {
  id: number;
  objeto: Objeto;
  /** Sin vuelo (2D o movimiento reducido), sale una burbuja con el objeto. */
  burbuja: boolean;
}

/** `sinVuelo`: se pregunta al llegar cada objeto. */
export function useObjetos(puestos: readonly Puesto[], yo: Color | null, sinVuelo: () => boolean) {
  const [lanzado, lanzar] = useState<Lanzado | null>(null);
  const [golpes, golpear] = useState<Partial<Record<Color, Golpe>>>({});
  const plazos = useRef(new Set<ReturnType<typeof setTimeout>>());
  const siguiente = useRef(0);
  useEffect(() => () => plazos.current.forEach(clearTimeout), []);
  const luego = (ms: number, f: () => void) => plazos.current.add(setTimeout(f, ms));

  /** Ignora destinos vacíos, a uno mismo, a quien no juega y números desconocidos. */
  function recibir(quien: string, n: number): void {
    const leido = leerCodigo(n);
    const de = puestos.find((p) => p.jugadorId === quien)?.color;
    if (!leido || de === undefined || de === leido.a || !puestos.some((p) => p.color === leido.a)) return;
    const { objeto, a } = leido;
    const id = ++siguiente.current;
    const plano = sinVuelo();
    if (!plano) lanzar({ id, objeto, de, a, desde: reloj() });
    luego(plano ? 0 : VUELO_MS, () => {
      golpear((antes) => ({ ...antes, [a]: { id, objeto, burbuja: plano } }));
      sonido.objeto(objeto);
      if (a === yo) sonido.vibrar(60);
      luego(GOLPE_MS, () => golpear((antes) => (antes[a]?.id === id ? { ...antes, [a]: undefined } : antes)));
    });
  }

  return { lanzado, golpes, recibir };
}
