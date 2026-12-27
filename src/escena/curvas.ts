// Tiempos y formas que comparten las escenas, sin Three.js.

/** Ninguna luz destella más de una vez en este plazo (WCAG 2.3.1 admite tres por segundo). */
export const ENTRE_DESTELLOS_MS = 1_000;

export const suave = (t: number) => t * t * (3 - 2 * t);

/** Sube y baja una sola vez entre 0 y 1. */
export const pulso = (t: number) => (t <= 0 || t >= 1 ? 0 : Math.sin(Math.PI * t));

/** Cuánto se avanzó de una animación, entre 0 y 1. */
export const avance = (ahora: number, desde: number, dura: number) => Math.min(1, Math.max(0, (ahora - desde) / dura));
