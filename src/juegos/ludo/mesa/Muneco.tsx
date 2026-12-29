// El muñequito de cada color, dibujado: la misma ficha con cara del tablero, para las pantallas sin escena.
import { TONOS } from '../escena/colores';
import type { Color } from '../motor';

export function Muneco({ color, className }: { color: Color; className?: string }) {
  const { neon, trazo } = TONOS[color];
  return (
    <svg className={className} viewBox="0 0 64 72" aria-hidden="true">
      <ellipse cx="32" cy="69" rx="19" ry="3" fill="#000" opacity="0.45" />
      <g fill={neon}>
        <ellipse cx="23" cy="65" rx="7" ry="5" />
        <ellipse cx="41" cy="65" rx="7" ry="5" />
        <ellipse cx="13" cy="50" rx="5" ry="7" transform="rotate(35 13 50)" />
        <ellipse cx="51" cy="50" rx="5" ry="7" transform="rotate(-35 51 50)" />
        <path d="M32 36C45 36 51 49 49 57C47 66 17 66 15 57C13 49 19 36 32 36Z" />
        <circle cx="32" cy="25" r="23" />
      </g>
      <ellipse cx="32" cy="54" rx="11" ry="9" fill="#fff" opacity="0.92" />
      <path d={trazo} fill={neon} transform="translate(24.5 46.5) scale(0.235)" />
      <ellipse cx="32" cy="7" rx="11" ry="5" fill="#fff" opacity="0.55" />
      <g fill="#fff">
        <circle cx="23" cy="25" r="7.5" />
        <circle cx="41" cy="25" r="7.5" />
      </g>
      <g fill="#140b33">
        <circle cx="24" cy="26" r="4.3" />
        <circle cx="40" cy="26" r="4.3" />
      </g>
      <g fill="#fff">
        <circle cx="25.6" cy="24.2" r="1.5" />
        <circle cx="41.6" cy="24.2" r="1.5" />
      </g>
      <path d="M27 36Q32 41 37 36" fill="none" stroke="#140b33" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
