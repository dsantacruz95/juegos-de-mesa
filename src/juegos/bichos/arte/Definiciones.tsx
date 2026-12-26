import { Bichos } from './bichos';
import { Organos } from './organos';
import { Otros } from './otros';
import { VOLUMEN } from './pincel';

const IRIS = ['#ff4d6a', '#ffd93b', '#6bdc2a', '#2f9bf0', '#b44bff'];

/** Define los dibujos una sola vez; va en la raíz de BICHOS. No usar `display: none`: se pierden los degradados. */
export function Definiciones() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        {Object.entries(VOLUMEN).map(([nombre, [luz, cuerpo, sombra]]) => (
          <radialGradient key={nombre} id={`bx-${nombre}`} cx="0.35" cy="0.28" r="0.85">
            <stop offset="0" stopColor={luz} />
            <stop offset="0.45" stopColor={cuerpo} />
            <stop offset="1" stopColor={sombra} />
          </radialGradient>
        ))}
        <linearGradient id="bx-iris" x1="0" y1="0" x2="1" y2="1">
          {IRIS.map((color, i) => (
            <stop key={color} offset={i / (IRIS.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <Bichos />
      <Organos />
      <Otros />
    </svg>
  );
}
