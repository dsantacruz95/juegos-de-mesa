import { TONOS } from '../escena/colores';
import type { Color } from '../motor';

export const Simbolo = ({ color, className }: { color: Color; className?: string }) => (
  <svg className={className} viewBox="0 0 64 64" role="img" aria-label={TONOS[color].simbolo}>
    <path d={TONOS[color].trazo} fill="currentColor" />
  </svg>
);
