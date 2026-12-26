export interface Juego {
  id: string;
  nombre: string;
  resumen: string;
  /** Relativa a la portada. */
  ruta: string;
  jugadores: string;
}

export const CATALOGO: readonly Juego[] = [
  {
    id: 'zas',
    nombre: '¡Zas!',
    resumen: 'Escribe una palabra de la categoría, apaga su letra y pasa el turno antes de que se acabe el tiempo.',
    ruta: './zas/',
    jugadores: '2 a 8 jugadores',
  },
];
