// De lo que el guion va contando a la línea en pantalla, el anuncio al lector y los sonidos.
import { useEffect, useRef } from 'react';
import type { Acto, Cuadro } from '../guion';
import type { Color, Partida } from '../motor';
import * as sonido from './sonido';
import { ultimaFrase } from './textos';
import { reloj } from './useGuion';

/** Pasado esto, el suceso ya iba a medias (al entrar o volver a la pestaña) y no se hace sonar. */
const A_TIEMPO_MS = 400;

export function useNarracion(partida: Partida, { actual, actos }: { actual: Cuadro; actos: readonly Acto[] }, yo: Color | null) {
  const terminada = actual.libre && partida.fase === 'finPartida';
  const acto = actual.acto;
  const corte = useRef<() => void>(undefined);
  useEffect(() => {
    if (!acto || reloj() - acto.inicio > A_TIEMPO_MS || document.hidden) return;
    corte.current = sonido.jugada(acto.suceso);
  }, [acto?.suceso.id]);
  useEffect(() => () => corte.current?.(), []);
  // Al entrar con la partida ya terminada no se vuelve a celebrar.
  const yaSono = useRef(terminada);
  useEffect(() => {
    if (terminada && !yaSono.current) sonido.ganar();
    yaSono.current = terminada;
  }, [terminada]);

  return { frase: ultimaFrase(partida, actos, reloj(), yo), terminada };
}
