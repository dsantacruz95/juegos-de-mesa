// Cada jugador es un color y un lugar alrededor del equipo acostado en la mesa.
const COLORES = [
  ['cian', '#22e6ff'],
  ['magenta', '#ff3bd4'],
  ['lima', '#b6ff3b'],
  ['ámbar', '#ffc93b'],
  ['rojo', '#ff4d6a'],
  ['violeta', '#a98bff'],
  ['naranja', '#ff8a3b'],
  ['blanco', '#f4f2ff'],
] as const;

export const colorDe = (puesto: number) => COLORES[puesto]![1];
export const nombreDe = (puesto: number) => `Jugador ${puesto + 1} (${COLORES[puesto]![0]})`;

/**
 * Giro que deja el texto de frente a ese puesto. El 0 está abajo y se avanza en sentido horario:
 * 90° es la izquierda y 180° el lado de enfrente.
 */
export const giroDe = (puesto: number, jugadores: number) => (360 * puesto) / jugadores;
