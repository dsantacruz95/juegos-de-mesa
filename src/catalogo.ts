import { MAX_JUGADORES as CUPO_BINGO } from './juegos/bingo/motor/constantes';
import { MAX_JUGADORES as CUPO_BICHOS } from './juegos/bichos/motor/constantes';
import { MAX_JUGADORES as CUPO_TRIVIA } from './juegos/trivia/motor/constantes';
import { MAX_JUGADORES as CUPO_ZAS } from './juegos/zas/motor/constantes';
import type { IdJuego } from './ui/enlace';

export interface Juego {
  id: IdJuego | 'impostor';
  nombre: string;
  /** Qué se hace, en una línea: en la portada y en su lobby. */
  lema: string;
  /** Relativa a la portada. */
  ruta: string;
  jugadores: string;
  /** El color del juego, claro sobre el fondo: su tarjeta, sus salas en la lista y todas sus pantallas. */
  tono: string;
  /** Trazo SVG sobre 64 × 64; los huecos van dibujados al revés. */
  emblema: string;
  /** En `false` mientras no se puede jugar: no sale en la portada ni en el lobby. */
  listo?: false;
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
    lema: 'Piensa rápido, que se te va la letra.',
    ruta: './zas/',
    tono: '#ffc93b',
    jugadores: `2 a ${CUPO_ZAS} jugadores`,
    cupo: CUPO_ZAS,
    familia: 0,
    emblema: 'M36 3 11 36h18l-4 25 28-36H34z',
  },
  {
    id: 'bichos',
    nombre: 'BICHOS',
    lema: 'Cuida tu cuerpo y contagia al resto.',
    ruta: './bichos/',
    tono: '#b6ff3b',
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
    lema: 'Uno canta, los demás a marcar.',
    ruta: './bingo/',
    tono: '#ff3bd4',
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
    id: 'ocholocos',
    nombre: 'Ocho locos',
    lema: 'Suelta tus cartas y que robe otro.',
    ruta: './ocho-locos/',
    tono: '#ff4d6a',
    jugadores: '2 a 8 jugadores',
    cupo: 8,
    familia: 3,
    // El 8 loco: cuerpo y gorro; luego la cara y la boca, y las pupilas.
    emblema:
      'M32 12C42 12 48 18 48 26C48 30 46 33.5 43 35.5C48.5 38 52 42.5 52 48C52 57 43 62 32 62S12 57 12 48C12 42.5 15.5 38 21 35.5C18 33.5 16 30 16 26C16 18 22 12 32 12Z' +
      'M23 11 17 2 28 8zM29 9 32 0 35 9zM36 8 47 2 41 11z' +
      'M32 18A9 7.5 0 1 0 32 33A9 7.5 0 1 0 32 18ZM20 44C20 53 25 57 32 57S44 53 44 44Z' +
      'M28.5 21.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM37 24a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  },
  {
    id: 'ludo',
    nombre: 'Ludo',
    lema: 'Tira, corre y no te dejes comer.',
    ruta: './ludo/',
    tono: '#22e6ff',
    jugadores: '2 a 4 jugadores',
    cupo: 4,
    familia: 4,
    // Las cuatro casas con su ficha y, al centro, la meta.
    emblema:
      'M4 4h24v24H4zM36 4h24v24H36zM4 36h24v24H4zM36 36h24v24H36z' +
      'M16 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM48 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14z' +
      'M16 41a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM48 41a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM32 22 42 32 32 42 22 32z',
  },
  {
    id: 'trivia',
    nombre: 'Trivia',
    lema: 'Gira, acierta y junta a la banda.',
    ruta: './trivia/',
    tono: '#ff9a3c',
    jugadores: `2 a ${CUPO_TRIVIA} jugadores`,
    cupo: CUPO_TRIVIA,
    familia: 5,
    listo: false,
    // Aro; luego la interrogación.
    emblema:
      'M32 3a29 29 0 1 1 0 58 29 29 0 0 1 0-58zM32 10a22 22 0 1 0 0 44 22 22 0 0 0 0-44z' +
      'M22 27a10 10 0 1 1 14 9.200V39.500H28.500V31H32a4 4 0 1 0-4-4zM28.500 42.500H36V49.500H28.500z',
  },
  {
    id: 'impostor',
    nombre: 'El Impostor',
    lema: 'Uno de ustedes no sabe la palabra.',
    ruta: './impostor/',
    tono: '#b07bff',
    jugadores: '3 a 20 · un solo celular',
    // Antifaz; luego los ojos.
    emblema:
      'M32 27.2C26.2 20.2 14 24.3 3 15.6C1.8 29.5 5.3 45.8 17.5 46.3C25 46.6 27.1 38.8 32 36.8C36.9 38.8 39 46.6 46.5 46.3C58.7 45.8 62.2 29.5 61 15.6C50 24.3 37.8 20.2 32 27.2Z' +
      'M10 27.2C14.6 26 23.3 28.1 26.5 34.5C21.6 38.8 12.3 37.1 10 27.2ZM54 27.2C51.7 37.1 42.4 38.8 37.5 34.5C40.7 28.1 49.4 26 54 27.2Z',
  },
];

export const juegoDe = (id: IdJuego): JuegoConSala => CATALOGO.find((j): j is JuegoConSala => j.id === id)!;

export const PUBLICADOS = CATALOGO.filter((j) => j.listo !== false);
export const publicado = (id: IdJuego): boolean => juegoDe(id).listo !== false;

/** De qué juego es un protocolo; undefined si aquí no se conoce. */
export const familiaDe = (version: number): IdJuego | undefined =>
  CATALOGO.find((j): j is JuegoConSala => 'familia' in j && j.familia === Math.floor(version / 100))?.id;
