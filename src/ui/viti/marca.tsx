// La marca en las pantallas comunes: Viti de personaje y lo que flota cuando no hay un juego en particular.
import type { ReactNode } from 'react';
import type { Animo, Identidad } from '../identidad';
import { Cabeza, type Gesto } from './Cabeza';

/** La V, en el cuadro de 64 × 64 de los emblemas, con la cabeza de Viti en el hueco. */
export const EMBLEMA_VITI = 'M2 18H18L32 48 46 18H62L42 60H22ZM32 3a13 13 0 1 1 0 26 13 13 0 0 1 0-26z';

const GESTOS: Record<Animo, Gesto> = {
  normal: {},
  feliz: { ojos: 'risa', boca: 'risa' },
  triste: { ojos: 'abajo', boca: 'triste', cejas: 'triste' },
  busca: { ojos: 'arriba', cejas: 'alto' },
};

function Viti({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="0 0 100 100" overflow="visible">
      <Cabeza {...GESTOS[animo]} />
    </svg>
  );
}

const pieza = (relleno: string, contorno: string, dentro?: ReactNode) => (
  <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
    <path d={contorno} fill={relleno} stroke="#16042b" strokeWidth={5} />
    {dentro}
  </svg>
);

export const IDENTIDAD_VITI: Identidad = {
  apoyo: '#ff2fb4',
  Personaje: Viti,
  piezas: [
    pieza('#ffc21a', 'M4 20H30L50 62 70 20H96L64 92H36Z'),
    <Viti key="viti" animo="feliz" />,
    pieza('#22e6ff', 'M22 10H78Q90 10 90 22V78Q90 90 78 90H22Q10 90 10 78V22Q10 10 22 10Z', <path d="M30 30h.1M50 50h.1M70 70h.1M70 30h.1M30 70h.1" stroke="#16042b" strokeWidth={13} />),
    pieza('#b6ff3b', 'M50 5 62 37 96 38 69 59 79 92 50 73 21 92 31 59 4 38 38 37Z'),
    <Viti key="busca" animo="busca" />,
  ],
  lema: 'Juegos en familia, sin picones.',
  salas: ['La sala de siempre', 'Sin picones', 'La revancha'],
  frases: {
    cargando: ['Prendiendo los focos…', 'Viti ya viene gateando…'],
    creando: ['Poniendo la mesa…', 'Colgando el cartel…'],
    entrando: ['Tocando la puerta…', 'Haciéndote un sitio…'],
  },
  consejos: [],
};
