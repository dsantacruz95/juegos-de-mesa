export { HUECO_MS } from '../../../sala/nucleo/juego';

export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 8;
/** Con cuántos conectados se puede jugar en parejas. */
export const JUGADORES_EN_PAREJAS: readonly number[] = [4, 6, 8];
export const CARTAS_AL_REPARTIR = 7;
/** Ocho +2 y cuatro +4 seguidos. */
export const MAX_CASTIGO = 32;
export const ROBA_POR_OLVIDO = 2;
export const ROBA_POR_ACUSAR_MAL = 1;
/** Lo que como mínimo se puede acusar a quien quedó con una carta. */
export const MIN_PILLADO_MS = 4_000;
/** Margen para una jugada enviada a tiempo, como en los demás juegos. */
export const GRACIA_MS = 500;
export const MAX_SUCESOS = 24;
/** Las de arriba del descarte que viajan, para dibujar el montón. */
export const DESCARTE_A_LA_VISTA = 5;
export const SEGUNDOS_DE_TURNO = [20, 30, 60, null] as const;

/** Lo que se suma al límite del turno para que la animación no se coma el tiempo de quien juega. */
export const MARGEN_MS = {
  reparto: 2_800,
  jugada: 700,
  /** Salta, vuelta o cambio de color. */
  efecto: 700,
  /** Por carta robada de un castigo, hasta `robarTope`. */
  robar: 110,
  robarTope: 1_600,
} as const;
