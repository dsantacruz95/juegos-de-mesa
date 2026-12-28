import type { CSSProperties } from 'react';

/** Un color por asiento, el mismo en el celular y en la mesa de PC. */
const TONOS = ['var(--neon-cian)', 'var(--neon-magenta)', 'var(--neon-ambar)', '#a78bfa', '#3db8ff', '#ff8a3d'];

export const tonoDe = (puestos: readonly { id: string }[], id: string) =>
  ({ '--jugador': TONOS[puestos.findIndex((p) => p.id === id) % TONOS.length] }) as CSSProperties;
