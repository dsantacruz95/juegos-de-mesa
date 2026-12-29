// Los cuatro colores y su símbolo, para la escena, la versión 2D y los textos: sin Three.js.
import type { Color } from '../motor';

export interface Tono {
  nombre: string;
  /** Para textos y bordes de neón. */
  neon: string;
  /** El de las fichas y losas: más hondo, para que las luces no lo laven. */
  solido: number;
  simbolo: string;
  /** Trazo SVG absoluto sobre 64 × 64, solo con M, L, C y Z. */
  trazo: string;
}

export const TONOS: Record<Color, Tono> = {
  0: { nombre: 'Celeste', neon: '#22e6ff', solido: 0x00a9ec, simbolo: 'rayo', trazo: 'M38 4L11 37L29 37L24 60L53 26L35 26Z' },
  1: {
    nombre: 'Magenta', neon: '#ff3bd4', solido: 0xf5189f, simbolo: 'corazón',
    trazo: 'M32 58C10 43 4 32 4 21C4 11 11 5 19 5C25 5 30 9 32 15C34 9 39 5 45 5C53 5 60 11 60 21C60 32 54 43 32 58Z',
  },
  2: {
    nombre: 'Lima', neon: '#b6ff3b', solido: 0x76d60c, simbolo: 'trébol',
    trazo: 'M25 61C29 53 30 47 30 40C25 48 6 48 5 34C4 24 14 18 23 23C15 12 21 3 32 3C43 3 49 12 41 23C50 18 60 24 59 34C58 48 39 48 34 40C34 47 35 53 39 61Z',
  },
  3: {
    nombre: 'Ámbar', neon: '#ffa51f', solido: 0xff8a00, simbolo: 'luna',
    trazo: 'M41 4C22 5 8 18 8 34C8 50 21 61 36 60C46 59 53 55 57 47C41 51 28 43 27 30C26 19 32 10 41 4Z',
  },
};

const radios = Array.from({ length: 10 }, (_, i) => [i % 2 ? 13 : 30, (i * Math.PI) / 5 - Math.PI / 2] as const);
export const ESTRELLA = `M${radios.map(([r, g]) => `${(32 + r * Math.cos(g)).toFixed(1)} ${(33 + r * Math.sin(g)).toFixed(1)}`).join('L')}Z`;
