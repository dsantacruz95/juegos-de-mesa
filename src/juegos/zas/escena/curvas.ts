// Tiempos y formas de las animaciones, sin Three.js.

export const DURACION = {
  apagar: 400,
  devolver: 300,
  eliminar: 700,
  ganar: 1_500,
  /** Con movimiento reducido todo es este fundido. */
  fundido: 150,
} as const;

/** Ninguna luz destella más de una vez en este plazo (WCAG 2.3.1 admite tres por segundo). */
export const ENTRE_DESTELLOS_MS = 1_000;

export const suave = (t: number) => t * t * (3 - 2 * t);

/** Sube y baja una sola vez entre 0 y 1. */
export const pulso = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));

/** Latido de los últimos segundos: una subida por segundo. */
export const latido = (ms: number) => (1 - Math.cos((2 * Math.PI * ms) / 1_000)) / 2;

/** Cuánto se avanzó de una animación, entre 0 y 1. */
export const avance = (ahora: number, desde: number, dura: number) => Math.min(1, Math.max(0, (ahora - desde) / dura));
