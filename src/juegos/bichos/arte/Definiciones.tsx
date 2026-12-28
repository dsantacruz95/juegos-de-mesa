import { Bichos } from './bichos';
import { Emotes } from './emotes';
import { Expansion } from './expansion';
import { Mutantes } from './mutantes';
import { Organos } from './organos';
import { Otros } from './otros';
import { VOLUMEN } from './pincel';
import { Viti } from './viti';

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
        {/* La piel de Viti: el brillo más centrado y suave que en los bichos. */}
        <radialGradient id="bx-piel" cx="0.38" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffe9d2" />
          <stop offset="0.55" stopColor="#f8c096" />
          <stop offset="1" stopColor="#c97a4a" />
        </radialGradient>
        <linearGradient id="bx-iris" x1="0" y1="0" x2="1" y2="1">
          {IRIS.map((color, i) => (
            <stop key={color} offset={i / (IRIS.length - 1)} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      <Bichos />
      <Organos />
      <Otros />
      <Viti />
      <Emotes />
      <Mutantes />
      <Expansion />
    </svg>
  );
}
