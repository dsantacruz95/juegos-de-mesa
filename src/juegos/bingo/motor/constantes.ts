export { HUECO_MS } from '../../../sala/nucleo/juego';

export const MIN_JUGADORES = 2;
/** Cartillas por sala; la del cantador cuenta. */
export const MAX_JUGADORES = 20;
export const BOLILLAS = 75;
/** Casilla libre, siempre marcada. Las casillas van por filas, de 0 a 24. */
export const CENTRO = 12;
export const MIN_CASILLAS = 4;
export const ENTRE_BOLILLAS_MS = 2_000;
export const ENTRE_CARTILLAS_MS = 1_000;
export const CASTIGOS_MS = [3_000, 6_000, 12_000, 24_000, 30_000] as const;
/** Sin bolillas por salir, lo que espera un rechazado para volver a cantar. */
export const VOLVER_A_CANTAR_MS = 10_000;
/** Margen para el toque de quien estima la hora del anfitrión. */
export const GRACIA_MS = 500;
export const MAX_SUCESOS = 10;
/** Cartillas descartadas que se recuerdan: 50 cambios por persona en una sala llena. */
export const MAX_ENTREGADAS = 1_000;
