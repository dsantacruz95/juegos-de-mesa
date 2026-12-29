// Colores, formas y trazos comunes. Todo se dibuja con trazos propios: ningún número depende de la letra del equipo.
import type { ReactNode } from 'react';
import type { Color } from '../motor';

export const TINTA = '#0b0620';

/** `neon` es la línea; luz, cuerpo y sombra son el relleno de la carta. */
export const PINTURA: Record<Color, { neon: string; luz: string; cuerpo: string; sombra: string }> = {
  fucsia: { neon: '#ff5fdc', luz: '#ff7fe0', cuerpo: '#d6129a', sombra: '#4f0550' },
  cian: { neon: '#4beeff', luz: '#7fefff', cuerpo: '#0b93d6', sombra: '#062a6b' },
  lima: { neon: '#c3ff4a', luz: '#d5ff7a', cuerpo: '#4fa50e', sombra: '#0f3d12' },
  ambar: { neon: '#ffcf4a', luz: '#ffdf7a', cuerpo: '#f07d08', sombra: '#742000' },
};

/** Sobre 100 × 100. */
export const SIMBOLO: Record<Color, string> = {
  fucsia: 'M62 5L19 55Q16 59 21 59H42L34 91Q33 97 38 92L81 43Q84 39 79 39H57L67 9Q68 1 62 5Z',
  cian: 'M50 6Q54 6 57 11C67 27 82 46 82 63A32 32 0 0 1 18 63C18 46 33 27 43 11Q46 6 50 6Z',
  lima: 'M88 10Q91 10 91 14C95 60 72 92 38 86C30 85 25 81 22 78L12 90Q8 93 6 89T10 81L17 71C6 36 36 8 88 10Z',
  ambar:
    'M45 10Q50 1 55 10L64 30Q65 33 69 33L90 36Q99 38 92 45L77 59Q75 62 75 65L79 86Q80 95 72 91L53 81Q50 79 47 81L28 91Q20 95 21 86L25 65Q25 62 23 59L8 45Q1 38 10 36L31 33Q35 33 36 30Z',
};
/** El detalle de dentro: la chispa, el brillo, la nervadura y los ojos de la estrella. */
export const DETALLE: Record<Color, string> = {
  fucsia: 'M54 22L36 46',
  cian: 'M32 62q0 16 14 20',
  lima: 'M24 75C38 55 54 40 74 28M42 56l-3-16M54 45l19 3',
  ambar: 'M38 45v10M62 45v10M41 66q9 8 18 0',
};

/** Números y signos en tubo de neón, sobre 60 × 80. */
export const GLIFO: Record<string, string> = {
  '0': 'M30 11C17 11 12 24 12 40S17 69 30 69S48 56 48 40S43 11 30 11Z',
  '1': 'M17 24L33 11V69',
  '2': 'M12 27C13 5 47 6 47 27C47 44 13 53 12 69H49',
  '3': 'M13 11H46L28 34C55 33 55 69 29 69C20 69 14 65 11 58',
  '4': 'M39 69V11L10 51H51',
  '5': 'M46 11H18L15 37C27 27 49 31 49 50C49 71 21 76 11 60',
  '6': 'M41 11C22 19 11 35 11 50C11 75 49 75 49 50C49 31 21 28 12 45',
  '7': 'M11 11H49L26 69',
  '8': 'M30 38C13 34 14 11 30 11S47 34 30 38C8 43 9 69 30 69S52 43 30 38Z',
  '9': 'M19 69C38 61 49 45 49 30C49 5 11 5 11 30C11 49 39 52 48 35',
  '+': 'M30 22V58M12 40H48',
};

/** Las letras de los rótulos: ancho y trazo, con la misma altura que los números. */
export const LETRA: Record<string, [number, string]> = {
  A: [60, 'M10 69L30 11L50 69M18 48H42'],
  C: [58, 'M49 22C38 5 11 8 11 40S38 75 49 58'],
  D: [60, 'M13 11V69H24C58 69 58 11 24 11Z'],
  E: [56, 'M47 11H14V69H47M14 39H40'],
  G: [60, 'M48 21C38 5 11 8 11 40S42 76 49 60V43H34'],
  H: [60, 'M12 11V69M48 11V69M12 40H48'],
  I: [26, 'M13 11V69'],
  L: [54, 'M13 11V69H46'],
  M: [74, 'M10 69L15 11L37 46L59 11L64 69'],
  N: [62, 'M13 69V11L49 69V11'],
  O: [64, 'M32 11C3 11 3 69 32 69S61 11 32 11Z'],
  P: [58, 'M13 69V11H30C54 11 54 43 30 43H13'],
  R: [58, 'M13 69V11H30C53 11 53 41 30 41H13M30 41L49 69'],
  S: [58, 'M47 20C38 6 12 9 13 25C14 42 48 36 48 54C48 73 18 74 10 57'],
  T: [60, 'M8 11H52M30 11V69'],
  U: [60, 'M11 11V46C11 77 49 77 49 46V11'],
  Ú: [60, 'M11 11V46C11 77 49 77 49 46V11M28 -6L38 -16'],
  V: [60, 'M9 11L30 69L51 11'],
  '!': [28, 'M14 9V44M14 66V68'],
  '¡': [28, 'M14 12V14M14 36V71'],
  ' ': [30, ''],
};

/** Un tubo: contorno de tinta, cuerpo claro y el gas de color por dentro. */
export function Tubo({ d, gas, grosor = 13, tinta = TINTA }: { d: string; gas: string; grosor?: number; tinta?: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={tinta} strokeWidth={grosor * 1.75} />
      <path d={d} stroke="#fff" strokeWidth={grosor} />
      <path d={d} stroke={gas} strokeWidth={grosor * 0.24} opacity={0.6} />
    </g>
  );
}

/** Forma con neón: dos halos tenues detrás y la línea nítida encima. */
export function Neon({ d, color, relleno = 'none', grosor = 2.4 }: { d: string; color: string; relleno?: string; grosor?: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d={d} fill="none" stroke={color} strokeWidth={grosor * 4.5} opacity={0.13} />
      <path d={d} fill="none" stroke={color} strokeWidth={grosor * 2.4} opacity={0.3} />
      <path d={d} fill={relleno} stroke={color} strokeWidth={grosor} />
    </g>
  );
}

export function Simbolo({ id, caja = '0 0 100 100', children }: { id: string; caja?: string; children: ReactNode }) {
  return (
    <symbol id={id} viewBox={caja} overflow="visible">
      {children}
    </symbol>
  );
}
