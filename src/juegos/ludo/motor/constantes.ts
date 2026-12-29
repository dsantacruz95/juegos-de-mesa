export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 4;

/** Avance de una ficha: en su base, en el recorrido (0 a 50), en su pasillo (51 a 55) o en la meta. */
export const BASE = -1;
export const ULTIMA_DEL_RECORRIDO = 50;
export const META = 56;

export const CASILLAS = 52;
/** Casillas entre la salida de un color y la del siguiente. */
export const ENTRE_SALIDAS = 13;
/** La estrella está a tantas casillas de cada salida. */
export const ESTRELLA = 8;

export const SEGUNDOS_DE_TURNO = [15, 30, null] as const;
export const SEGUNDOS_POR_DEFECTO = 15;
/** Margen para una jugada enviada a tiempo, como en los demás juegos. */
export const GRACIA_MS = 500;
/** Lo mínimo que le queda a quien vuelve por segunda vez en el mismo turno. */
export const REMATE_MS = 5_000;
/** Vencidos seguidos que dejan a alguien en automático. */
export const VENCIDOS_PARA_AUTOMATICO = 3;
/** Lo que espera el juego antes de cada paso de quien está en automático o desconectado. */
export const AUTOMATICO_MS = 2_000;
export const MAX_SUCESOS = 16;
export { HUECO_MS } from '../../../sala/nucleo/juego';
