// El Impostor en las pantallas comunes: el del antifaz, mirando de reojo.
import { CATALOGO } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';

const TINTA = '#0b0718';

function Espia({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="0 0 100 100" strokeLinejoin="round" strokeLinecap="round">
      <path d="M14 100q2-26 36-26t36 26Z" fill="#3b2285" stroke={TINTA} strokeWidth="3.500" />
      <path d="m40 77 10 13 10-13" fill="#f4f2ff" stroke={TINTA} strokeWidth="3" />
      <circle cx="50" cy="52" r="31" fill="#f8c096" stroke={TINTA} strokeWidth="3.500" />
      {/* El antifaz y su lazo. */}
      <path d="M17 41q33-9 66 0 3 21-13 23-13 1-20-8-7 9-20 8-16-2-13-23Z" fill="#7a3df0" stroke={TINTA} strokeWidth="3.500" />
      <path d="M22 45q12-4 24-3" stroke="#c9a8ff" strokeWidth="3.500" fill="none" />
      <Cara animo={animo} y={51} r={8.500} boca={72} />
      <path d="M25 30q-1-26 12-26 6 0 13 5 7-5 13-5 13 0 12 26Z" fill="#2a1a5e" stroke={TINTA} strokeWidth="3.500" />
      <path d="M25 24h50v8H25Z" fill="#b07bff" />
      <path d="M8 33q42-11 84 0-6 8-42 8T8 33Z" fill="#2a1a5e" stroke={TINTA} strokeWidth="3.500" />
    </svg>
  );
}

const Carta = ({ signo, color }: { signo: string; color: string }) => (
  <svg viewBox="0 0 100 100">
    <rect x="20" y="8" width="60" height="84" rx="10" fill="#1b1040" stroke={color} strokeWidth="5" />
    <text x="50" y="68" textAnchor="middle" fontSize="52" fontWeight="900" fill={color}>
      {signo}
    </text>
  </svg>
);

export const IDENTIDAD_IMPOSTOR: Identidad = {
  apoyo: '#22e6ff',
  Personaje: Espia,
  piezas: [
    <Carta key="a" signo="?" color="#b07bff" />,
    <Carta key="b" signo="!" color="#22e6ff" />,
    <Carta key="c" signo="?" color="#ff3bd4" />,
  ],
  lema: CATALOGO.find((j) => j.id === 'impostor')!.lema,
  salas: ['Alguien miente'],
  frases: { cargando: ['Poniéndose el antifaz…'], creando: ['Repartiendo secretos…'], entrando: ['Entrando de puntitas…'] },
  consejos: [],
};
