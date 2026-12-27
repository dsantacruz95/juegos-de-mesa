// Tiempos y formas de las animaciones, sin Three.js.
import { avance, ENTRE_DESTELLOS_MS, pulso, suave } from '../../../escena/curvas';

export { avance, ENTRE_DESTELLOS_MS, pulso, suave };

export const DURACION = {
  apagar: 400,
  devolver: 300,
  eliminar: 700,
  ganar: 1_500,
  /** Con movimiento reducido todo es este fundido. */
  fundido: 150,
} as const;

/** Latido de los últimos segundos: una subida por segundo. */
export const latido = (ms: number) => (1 - Math.cos((2 * Math.PI * ms) / 1_000)) / 2;
