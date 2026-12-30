import type { Ubicacion } from '../ubicacion';

export interface AnuncioSala {
  codigo: string;
  titulo: string;
  ubicacion: Ubicacion;
  jugadores: number;
  fase: 'esperando' | 'jugando';
  conClave: boolean;
  /** Ausente es ¡Zas!, para que su anuncio no cambie. */
  juego?: 'bichos' | 'bingo' | 'ocholocos' | 'ludo' | 'trivia';
  /** Solo BICHOS. En el anuncio viaja como `j: 'bichosx'`. */
  expansion?: true;
  /** Quien la dirige salió un momento. No viaja en el anuncio: se sabe por la sala. */
  enPausa?: true;
}

export interface Publicacion {
  actualizar(a: AnuncioSala): void;
  retirar(): void;
  /** Deja de publicar sin borrar el anuncio. */
  abandonar(): void;
  /** Avisa si el anuncio está o no en el lobby. */
  alCambiar(f: (visible: boolean) => void): void;
}

export type EstadoServicio = 'conectando' | 'activo' | 'caido';

export interface Directorio {
  /** Las salas llegan de la más reciente a la más antigua. Devuelve cómo dejar de observar. */
  observar(f: (salas: AnuncioSala[], servicio: EstadoServicio) => void): () => void;
  publicar(a: AnuncioSala): Publicacion;
}
