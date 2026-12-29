// El personaje del juego, suelto. Necesita <Definiciones /> montado en la página.
import type { CSSProperties } from 'react';
import type { Pose } from './loco';

export type { Pose };

export function Ocho({ pose = 'contenta', className, style }: { pose?: Pose; className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 -10 100 145" className={className} style={style} aria-hidden="true" data-pose={pose}>
      <use href={`#ol-ocho-${pose}`} x="0" y="-10" width="100" height="145" />
    </svg>
  );
}
