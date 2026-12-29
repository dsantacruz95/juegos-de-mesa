// El ambiente detrás del tablero: los símbolos de las casas flotando y el suelo de neón. Solo CSS: no despierta a la escena.
import type { CSSProperties } from 'react';
import { TONOS } from '../escena/colores';
import type { Color } from '../motor';
import estilos from './Fondo.module.css';

const FLOTANTES: readonly (readonly [Color, number, number, number])[] = [
  [0, 4, 30, 150], [1, 88, 20, 130], [2, 82, 74, 170], [3, 10, 76, 120], [1, 30, 6, 80], [0, 66, 88, 90], [3, 62, 4, 70], [2, 24, 92, 84],
];

export const Fondo = ({ turno }: { turno: Color | null }) => (
  <div className={estilos.fondo} aria-hidden="true" style={{ '--luz': turno === null ? '#7d6bff' : TONOS[turno].neon } as CSSProperties}>
    <div className={estilos.foco} />
    <div className={estilos.suelo} />
    {FLOTANTES.map(([color, x, y, lado], i) => (
      <svg
        key={i}
        viewBox="-6 -6 76 76"
        style={{ left: `${x}%`, top: `${y}%`, width: lado, color: TONOS[color].neon, '--fase': `${-i * 3.1}s`, '--dura': `${17 + i * 2}s` } as CSSProperties}
      >
        <path d={TONOS[color].trazo} />
      </svg>
    ))}
  </div>
);
