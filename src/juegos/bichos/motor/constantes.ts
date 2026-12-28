export { HUECO_MS } from '../../../sala/nucleo/juego';

export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 6;
export const CARTAS_EN_MANO = 3;
/** Órganos sanos de distinto color con los que se gana. */
export const SANOS_PARA_GANAR = 4;
/** Margen para una jugada enviada a tiempo, como en ¡Zas!. */
export const GRACIA_MS = 500;
export const MAX_SUCESOS = 20;
export const SEGUNDOS_DE_TURNO = [30, 60, 90, null] as const;
export const SEGUNDOS_POR_DEFECTO = 60;
/** Lo que una carta queda en el aire en la expansión, para que quien tenga una Burbuja la use. Siempre igual. */
export const VENTANA_MS = 5_000;
