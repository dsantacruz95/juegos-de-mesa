import { MAX_JUGADORES as CUPO_BINGO } from './juegos/bingo/motor/constantes';
import { MAX_JUGADORES as CUPO_BICHOS } from './juegos/bichos/motor/constantes';
import { MAX_JUGADORES as CUPO_ZAS } from './juegos/zas/motor/constantes';
import type { IdJuego } from './ui/enlace';

export interface Juego {
  id: IdJuego | 'impostor';
  nombre: string;
  resumen: string;
  /** Relativa a la portada. */
  ruta: string;
  jugadores: string;
  /** Trazo SVG sobre 64 × 64; los huecos van dibujados al revés. */
  emblema: string;
}

/** El que se juega en salas: el único que ve el lobby. */
export interface JuegoConSala extends Juego {
  id: IdJuego;
  cupo: number;
  /** Las centenas de la versión de su protocolo: dicen de qué juego es una sala guardada. */
  familia: number;
}

export const CATALOGO: readonly (Juego | JuegoConSala)[] = [
  {
    id: 'zas',
    nombre: '¡Zas!',
    resumen: 'Escribe una palabra de la categoría, apaga su letra y pasa el turno antes de que se acabe el tiempo.',
    ruta: './zas/',
    jugadores: `2 a ${CUPO_ZAS} jugadores`,
    cupo: CUPO_ZAS,
    familia: 0,
    emblema: 'M36 3 11 36h18l-4 25 28-36H34z',
  },
  {
    id: 'bichos',
    nombre: 'BICHOS',
    resumen: 'Junta cuatro órganos sanos de colores distintos antes que nadie, mientras les sueltas tus bichos.',
    ruta: './bichos/',
    jugadores: `2 a ${CUPO_BICHOS} jugadores`,
    cupo: CUPO_BICHOS,
    familia: 2,
    // Cuerpo, antenas y patas; luego ojos, pupilas y sonrisa.
    emblema:
      'M32 15C47 15 54 27 54 39C54 51 44 60 32 60S10 51 10 39C10 27 17 15 32 15Z' +
      'M15 8 19 6 28 18 23 20zM45 6 49 8 41 20 36 18zM16 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM48 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z' +
      'M3 25 6 21 15 28 12 32zM2 38h10v5H2zM13 46 17 50 7 58 3 55zM52 32 49 28 58 21 61 25zM62 43H52V38H62zM61 55 57 58 47 50 51 46z' +
      'M23 26a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM41 26a8 8 0 1 0 0 16 8 8 0 0 0 0-16z' +
      'M25 31a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM39 31a4 4 0 1 1 0 8 4 4 0 0 1 0-8z' +
      'M22 47Q32 59 42 47Q32 52 22 47Z',
  },
  {
    id: 'bingo',
    nombre: 'BINGO',
    resumen: 'Uno canta las bolillas y los demás marcan su cartilla. Completa la figura y grita ¡BINGO!',
    ruta: './bingo/',
    jugadores: `2 a ${CUPO_BINGO} jugadores`,
    cupo: CUPO_BINGO,
    familia: 1,
    // Bolilla; luego la B.
    emblema:
      'M32 3a29 29 0 1 1 0 58 29 29 0 0 1 0-58zM32 13a19 19 0 1 0 0 38 19 19 0 0 0 0-38z' +
      'M23 19H34a7 7 0 0 1 4.6 12.3A7.3 7.3 0 0 1 35 45H23zM29.5 24.5V29.5H33a2.5 2.5 0 0 0 0-5z' +
      'M29.5 34.5V39.5H34a2.5 2.5 0 0 0 0-5z',
  },
  {
    id: 'impostor',
    nombre: 'El Impostor',
    resumen: 'Todos reciben la misma palabra, menos uno. Den pistas, sospechen y descubran al impostor.',
    ruta: './impostor/',
    jugadores: '3 a 20 · un solo celular',
    // Antifaz; luego los ojos.
    emblema:
      'M32 27.2C26.2 20.2 14 24.3 3 15.6C1.8 29.5 5.3 45.8 17.5 46.3C25 46.6 27.1 38.8 32 36.8C36.9 38.8 39 46.6 46.5 46.3C58.7 45.8 62.2 29.5 61 15.6C50 24.3 37.8 20.2 32 27.2Z' +
      'M10 27.2C14.6 26 23.3 28.1 26.5 34.5C21.6 38.8 12.3 37.1 10 27.2ZM54 27.2C51.7 37.1 42.4 38.8 37.5 34.5C40.7 28.1 49.4 26 54 27.2Z',
  },
];

export const juegoDe = (id: IdJuego): JuegoConSala => CATALOGO.find((j): j is JuegoConSala => j.id === id)!;

/** De qué juego es un protocolo; undefined si aquí no se conoce. */
export const familiaDe = (version: number): IdJuego | undefined =>
  CATALOGO.find((j): j is JuegoConSala => 'familia' in j && j.familia === Math.floor(version / 100))?.id;
