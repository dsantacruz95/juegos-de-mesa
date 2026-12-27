import { MAX_JUGADORES as CUPO_BICHOS } from './juegos/bichos/motor/constantes';
import { MAX_JUGADORES as CUPO_ZAS } from './juegos/zas/motor/constantes';
import type { IdJuego } from './ui/enlace';

export interface Juego {
  id: IdJuego;
  nombre: string;
  resumen: string;
  /** Relativa a la portada. */
  ruta: string;
  jugadores: string;
  cupo: number;
  /** Trazo SVG sobre 64 × 64; los huecos van dibujados al revés. */
  emblema: string;
}

export const CATALOGO: readonly Juego[] = [
  {
    id: 'zas',
    nombre: '¡Zas!',
    resumen: 'Escribe una palabra de la categoría, apaga su letra y pasa el turno antes de que se acabe el tiempo.',
    ruta: './zas/',
    jugadores: `2 a ${CUPO_ZAS} jugadores`,
    cupo: CUPO_ZAS,
    emblema: 'M36 3 11 36h18l-4 25 28-36H34z',
  },
  {
    id: 'bichos',
    nombre: 'BICHOS',
    resumen: 'Junta cuatro órganos sanos de colores distintos antes que nadie, mientras les sueltas tus bichos.',
    ruta: './bichos/',
    jugadores: `2 a ${CUPO_BICHOS} jugadores`,
    cupo: CUPO_BICHOS,
    // Cuerpo, antenas y patas; luego ojos, pupilas y sonrisa.
    emblema:
      'M32 15C47 15 54 27 54 39C54 51 44 60 32 60S10 51 10 39C10 27 17 15 32 15Z' +
      'M15 8 19 6 28 18 23 20zM45 6 49 8 41 20 36 18zM16 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM48 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z' +
      'M3 25 6 21 15 28 12 32zM2 38h10v5H2zM13 46 17 50 7 58 3 55zM52 32 49 28 58 21 61 25zM62 43H52V38H62zM61 55 57 58 47 50 51 46z' +
      'M23 26a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM41 26a8 8 0 1 0 0 16 8 8 0 0 0 0-16z' +
      'M25 31a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM39 31a4 4 0 1 1 0 8 4 4 0 0 1 0-8z' +
      'M22 47Q32 59 42 47Q32 52 22 47Z',
  },
];

export const juegoDe = (id: IdJuego): Juego => CATALOGO.find((j) => j.id === id)!;
