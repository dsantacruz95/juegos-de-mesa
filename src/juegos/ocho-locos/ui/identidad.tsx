// Ocho locos en las pantallas comunes: el 8 loco, con la mirada arriba y la carcajada abajo.
import { juegoDe } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';

const TINTA = '#0b0718';
const COLORES = ['#ff3bd4', '#22d3ff', '#a6f02c', '#ffb01f'] as const;
const CUERPO =
  'M50 14C65 14 73 24 73 34C73 41 70 47 64 50C74 54 80 61 80 71C80 86 67 95 50 95S20 86 20 71C20 61 26 54 36 50C30 47 27 41 27 34C27 24 35 14 50 14Z';
const PELOS = ['M39 18C30 13 26 5 27-3C34 2 41 7 45 14Z', 'M45 15C41 7 42-1 47-8C51-1 53 7 52 14Z', 'M51 14C53 6 58-1 65-5C66 3 63 11 58 16Z', 'M56 16C61 9 69 4 78 3C75 11 70 17 63 20Z'];

function Loco({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="-5 -11 110 110" strokeLinejoin="round" strokeLinecap="round">
      <defs>
        <linearGradient id="pantalla-loco" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#ff5fdc" />
          <stop offset="0.36" stopColor="#ffb01f" />
          <stop offset="0.66" stopColor="#a6f02c" />
          <stop offset="1" stopColor="#22d3ff" />
        </linearGradient>
      </defs>
      <path d="M24 66C12 62 9 52 13 43M76 66C88 62 91 52 87 43" fill="none" stroke={TINTA} strokeWidth="9" />
      <path d="M24 66C12 62 9 52 13 43" fill="none" stroke={COLORES[1]} strokeWidth="4.500" />
      <path d="M76 66C88 62 91 52 87 43" fill="none" stroke={COLORES[3]} strokeWidth="4.500" />
      <circle cx="13" cy="40" r="6" fill="#fff" stroke={TINTA} strokeWidth="2.500" />
      <circle cx="87" cy="40" r="6" fill="#fff" stroke={TINTA} strokeWidth="2.500" />
      {PELOS.map((d, i) => (
        <path key={d} d={d} fill={COLORES[i]} stroke={TINTA} strokeWidth="2.500" />
      ))}
      <path d={CUERPO} fill="none" stroke="#fff" strokeWidth="9" opacity="0.28" />
      <path d={CUERPO} fill="url(#pantalla-loco)" stroke={TINTA} strokeWidth="3.500" />
      <path d="M33 29q3-7 10-9M27 70q0-8 6-12" fill="none" stroke="#fff" strokeWidth="4" opacity="0.8" />
      <Cara animo={animo} y={35} r={10} boca={69} />
    </svg>
  );
}

const Carta = ({ texto, color }: { texto: string; color: string }) => (
  <svg viewBox="0 0 100 100" textAnchor="middle" fontWeight="900" fill="#fff" stroke={TINTA} paintOrder="stroke">
    <rect x="19" y="4" width="62" height="92" rx="11" fill={color} stroke="#fff" strokeWidth="4" />
    <text x="50" y={texto.length > 1 ? 63 : 67} fontSize={texto.length > 1 ? 34 : 46} strokeWidth="8">
      {texto}
    </text>
  </svg>
);

export const IDENTIDAD_OCHO: Identidad = {
  apoyo: '#ffc93b',
  Personaje: Loco,
  piezas: [
    <Carta key="7" texto="7" color={COLORES[0]} />,
    <Carta key="+2" texto="+2" color="#1493e0" />,
    <Carta key="8" texto="8" color="#6b2bd9" />,
    <Carta key="3" texto="3" color="#5cae12" />,
    <Carta key="+4" texto="+4" color="#f08a00" />,
  ],
  lema: juegoDe('ocholocos').lema,
  salas: ['Locos de remate', 'Más cuatro para ti', 'La última y me voy', 'Nadie se salva del ocho', 'Roba, primo, roba'],
  frases: {
    cargando: ['Despertando a los ocho…', 'Peinando al loco…', 'Contando las cartas…'],
    creando: ['Barajando con maña…', 'Escondiendo los +4…', 'Afinando el «¡Última!»…'],
    entrando: ['Repartiéndote la mano…', 'Haciéndote sitio en la mesa…', 'Cortando el mazo…'],
  },
  consejos: [
    'Se juega por color, por número o por símbolo.',
    'El 8 loco va sobre cualquier carta, y tú eliges el color.',
    'Al quedarte con una carta grita «¡Última!», o te van a pillar.',
    'Sobre un +2 puedes poner otro +2 o un +4, y que robe el que sigue.',
    '¿No tienes qué jugar? Roba una: si sirve, puedes soltarla ahí mismo.',
  ],
};
