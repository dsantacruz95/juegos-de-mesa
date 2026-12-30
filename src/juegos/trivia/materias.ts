// La banda: el nombre de cada casilla, su personaje y su color. Sin React, para que también la use la escena.
import type { Casilla } from './motor/constantes';

export interface DeCasilla {
  /** Como se lee en la ruleta y sobre la pregunta. */
  nombre: string;
  personaje: string;
  color: string;
}

export const BANDA: Readonly<Record<Casilla, DeCasilla>> = {
  peru: { nombre: 'Perú', personaje: 'Chullito', color: '#ff4d6a' },
  mundo: { nombre: 'Mundo', personaje: 'Trota', color: '#ffc93b' },
  historia: { nombre: 'Historia', personaje: 'Ñaupa', color: '#b07bff' },
  deporte: { nombre: 'Deporte', personaje: 'Chimpún', color: '#b6ff3b' },
  viti: { nombre: 'Viti', personaje: 'Viti', color: '#ff3bd4' },
  ciencia: { nombre: 'Ciencia', personaje: 'Polo', color: '#22e6ff' },
  arte: { nombre: 'Arte y libros', personaje: 'Tomo', color: '#35f0a0' },
  cine: { nombre: 'Cine, tele y música', personaje: 'Bum', color: '#4f86ff' },
};
