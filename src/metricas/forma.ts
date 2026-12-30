// Lo que se cuenta de las salas: solo números, sin apodos, títulos ni cuentas. Si esto cambia, también cambian
// `database.rules.json` y lo que dice la página de privacidad.

/** Una sala abierta ahora. Se borra al cerrarla. */
export interface SalaEnVivo {
  /** Id del juego. */
  j: string;
  /** Con asiento y conectados. */
  n: number;
  /** Navegadores que sostiene, con quienes miran: cada uno gasta una conexión del plan gratuito. */
  c: number;
  e: 'esperando' | 'jugando';
  /** La partida en curso, para que quien tome el mando siga la misma. */
  p?: string;
}

/** Una partida, con un id al azar que no dice de qué sala fue. */
export interface Ficha {
  j: string;
  n: number;
  /** Una letra por opción: `x` Expansión, `v` Viti, `r` rápido, `p` parejas. */
  o?: string;
}

/** Sin renovar en este tiempo, la sala ya no está. */
export const CADUCA_MS = 300_000;
