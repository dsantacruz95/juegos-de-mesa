import { useEffect, useMemo, useReducer, useRef } from 'react';
import { cuadroEn, programar, type Acto, type Cuadro } from '../guion';
import { DADO_MS, type Partida, type Suceso } from '../motor';

/** El reloj de las animaciones: el mismo para el guion, `Lienzo` y la escena. */
export const reloj = () => performance.now();

/**
 * Lo que se ve ahora de una partida cuyo resultado ya llegó. Vuelve a pintar solo cuando cambia de acto o
 * cuando el dado se detiene; entre medio, la escena pide `cuadro(ahora)` por su cuenta.
 *
 * `hora` es la del estado que trajo estos sucesos (`estado.hora`), no el reloj medido del anfitrión: hasta el
 * primer `pong` ese reloj no sirve, y al entrar o recargar ya hay que saber por dónde va lo que se cuenta.
 */
export function useGuion(partida: Partida, sucesos: readonly Suceso[], hora: number, ahora: () => number = reloj) {
  const actos = useRef<Acto[] | null>(null);
  const [, repintar] = useReducer((n: number) => n + 1, 0);
  // Se programa al recibir, no al pintar dos veces lo mismo.
  useMemo(() => {
    const previos = actos.current;
    const visto = previos?.at(-1)?.suceso.id ?? -1;
    const nuevo = previos && sucesos.find((s) => s.id > visto);
    // Ya dentro, `estado.hora` puede ser la de la última revisión del reloj: lo nuevo empieza al llegar.
    actos.current = programar(previos ?? [], sucesos, ahora(), nuevo ? Math.max(hora, nuevo.t) : hora, previos === null);
  }, [sucesos]);
  const lista = actos.current!;
  const t = ahora();
  const actual = cuadroEn(partida, lista, t);

  const bordes = lista.flatMap((a) => [a.inicio, a.fin, ...(a.suceso.tipo === 'dado' ? [a.inicio + DADO_MS] : [])]);
  const siguiente = Math.min(...bordes.filter((b) => b > t));
  useEffect(() => {
    if (!Number.isFinite(siguiente)) return;
    const id = setTimeout(repintar, Math.max(0, siguiente - ahora()) + 4);
    return () => clearTimeout(id);
  });

  const cuadro = (en: number): Cuadro => cuadroEn(partida, actos.current!, en);
  return { cuadro, actual, actos: lista };
}
