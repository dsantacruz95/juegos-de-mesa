// Piezas comunes de los dibujos. Todos se dibujan en un lienzo de 100 × 100.
import type { ReactNode } from 'react';
import type { Color } from '../motor/cartas';
import estilos from './arte.module.css';

export const TINTA = '#0b0718';

/** Los colores con dibujo propio: los de las cartas y el acero del Riñón robot. */
export type ColorArte = Color;

export const NEON: Record<ColorArte, string> = {
  rojo: '#ff4d6a',
  verde: '#b6ff3b',
  azul: '#3db8ff',
  amarillo: '#ffd93b',
  multi: '#f4f2ff',
  gris: '#a9c1d9',
};

/** Luz, cuerpo y sombra de cada relleno. */
export const VOLUMEN = {
  rojo: ['#ff93a3', '#e11d48', '#6b0724'],
  verde: ['#e4ffa0', '#63c51f', '#14501a'],
  azul: ['#a6e4ff', '#1d7fe0', '#0b2a78'],
  amarillo: ['#fff3a6', '#f5ae0b', '#8a4300'],
  rosa: ['#ff9be8', '#d91cae', '#520a55'],
  gris: ['#f1f7ff', '#8397b0', '#27344c'],
} as const;

/** Forma con neón: dos halos tenues detrás y la línea nítida encima. */
export function Neon({ d, color, relleno = 'none', grosor = 2.4 }: { d: string; color: string; relleno?: string; grosor?: number }) {
  return (
    <>
      <path d={d} fill="none" stroke={color} strokeWidth={grosor * 4} opacity={0.13} />
      <path d={d} fill="none" stroke={color} strokeWidth={grosor * 2.3} opacity={0.3} />
      <path d={d} fill={relleno} stroke={color} strokeWidth={grosor} />
    </>
  );
}

export function Trazo({ d, color = TINTA, grosor = 3 }: { d: string; color?: string; grosor?: number }) {
  return <path d={d} fill="none" stroke={color} strokeWidth={grosor} />;
}

/** Reflejo sobre una superficie abultada. */
export function Brillo({ d, grosor = 3.5 }: { d: string; grosor?: number }) {
  return <path d={d} fill="none" stroke="#fff" strokeWidth={grosor} opacity={0.6} />;
}

/** Ojo con brillo. `dx` y `dy` dicen hacia dónde mira. */
export function Ojo({ x, y, r, p = r * 0.55, dx = 0, dy = 0 }: { x: number; y: number; r: number; p?: number; dx?: number; dy?: number }) {
  return (
    <g className={estilos.ojo}>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={TINTA} strokeWidth={1.8} />
      <g className={estilos.pupila}>
        <circle cx={x + dx} cy={y + dy} r={p} fill={TINTA} />
        <circle cx={x + dx + p * 0.35} cy={y + dy - p * 0.4} r={p * 0.38} fill="#fff" />
        <circle cx={x + dx - p * 0.4} cy={y + dy + p * 0.4} r={p * 0.18} fill="#fff" />
      </g>
    </g>
  );
}

export function Dibujo({ id, children }: { id: string; children: ReactNode }) {
  return (
    <symbol id={id} viewBox="0 0 100 100" overflow="visible" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </symbol>
  );
}
