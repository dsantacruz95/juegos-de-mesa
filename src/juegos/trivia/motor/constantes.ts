import type { Materia } from '../preguntas/tipos';

export { HUECO_MS } from '../../../sala/nucleo/juego';

export const MIN_JUGADORES = 2;
export const MAX_JUGADORES = 20;
export const MIN_EQUIPOS = 2;
export const MAX_EQUIPOS = 4;
/** Los segundos para responder y los personajes que hay que juntar. El primero es el de siempre. */
export const SEGUNDOS = [20, 15, 30] as const;
export const METAS = [7, 4] as const;
export const OPCIONES = 4;
export const MAX_FOCOS = 3;

/** Pasado este tiempo la ruleta gira sola. */
export const GIRAR_MS = 10_000;
export const GIRO_MS = 5_000;
export const ELEGIR_MS = 10_000;
export const RESULTADO_MS = 6_000;
/** Margen para la respuesta de quien estima la hora del anfitrión. */
export const GRACIA_MS = 500;
/** Al cumplirse gana quien vaya primero. */
export const TOPE_MS = 1_800_000;

/** Seguidas con la ruleta; con más de `MUCHOS` en juego, menos, para que les toque a todos. */
export const SEGUIDAS = 3;
export const SEGUIDAS_CON_MUCHOS = 2;
export const MUCHOS = 10;
export const MAX_DESEMPATES = 3;
export const MAX_SUCESOS = 10;

export type Casilla = Materia | 'viti';
/** Las casillas de la ruleta, en el sentido en que se dibujan. */
export const RULETA: readonly Casilla[] = ['peru', 'mundo', 'historia', 'deporte', 'viti', 'ciencia', 'arte', 'cine'];
