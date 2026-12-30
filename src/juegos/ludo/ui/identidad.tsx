// Ludo en las pantallas comunes: sus cuatro fichas, cada una con su símbolo, y el dado.
import { juegoDe } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';

const TINTA = '#0b0718';
/** Color, sombra y símbolo sobre 64 × 64. */
const FICHAS = {
  rayo: ['#22b8ff', '#0b5fc0', 'M38 4L11 37L29 37L24 60L53 26L35 26Z'],
  corazon: ['#ff3bb0', '#a30d6c', 'M32 58C10 43 4 32 4 21C4 11 11 5 19 5C25 5 30 9 32 15C34 9 39 5 45 5C53 5 60 11 60 21C60 32 54 43 32 58Z'],
  trebol: ['#8ee21c', '#3f8a06', 'M25 61C29 53 30 47 30 40C25 48 6 48 5 34C4 24 14 18 23 23C15 12 21 3 32 3C43 3 49 12 41 23C50 18 60 24 59 34C58 48 39 48 34 40C34 47 35 53 39 61Z'],
  luna: ['#ff9a1f', '#b35400', 'M41 4C22 5 8 18 8 34C8 50 21 61 36 60C46 59 53 55 57 47C41 51 28 43 27 30C26 19 32 10 41 4Z'],
} as const;

export function Ficha({ cual, animo, className }: { cual: keyof typeof FICHAS; animo: Animo; className?: string }) {
  const [color, sombra, simbolo] = FICHAS[cual];
  return (
    <svg className={className} viewBox="-7 -14 114 114" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
      <g fill={color} stroke={TINTA} strokeWidth="3.500">
        <path d="M33 88q-10 1-10 9h22v-9ZM67 88q10 1 10 9H55v-9Z" />
        <circle cx="19" cy="73" r="8" fill="#fff" />
        <circle cx="81" cy="73" r="8" fill="#fff" />
        <path d="M50 58q26 0 26 20 0 16-26 16T24 78q0-20 26-20Z" />
        <path d="M50 16c23 0 37 14 37 31S72 75 50 75 13 64 13 47s14-31 37-31Z" />
      </g>
      <ellipse cx="50" cy="84" rx="14" ry="8.500" fill="#fff" opacity="0.85" />
      <path d="M17 58q9 16 33 16t33-16q-8 11-33 11T17 58Z" fill={sombra} opacity="0.6" />
      <path d="M19 33C24 20 36 15 50 15s26 5 31 18q-31-10-62 0Z" fill="#fff" stroke={TINTA} strokeWidth="3" />
      <path d={simbolo} transform="translate(33 -11) scale(.54)" fill={color} stroke={TINTA} strokeWidth="6" />
      <Cara animo={animo} y={47} r={10.500} boca={64} />
    </svg>
  );
}

const Dado = () => (
  <svg viewBox="0 0 100 100">
    <rect x="10" y="10" width="80" height="80" rx="20" fill="#f4f2ff" stroke={TINTA} strokeWidth="4" />
    <path d="M31 31v.1M69 31v.1M50 50v.1M31 69v.1M69 69v.1" stroke="#2a1370" strokeWidth="16" strokeLinecap="round" />
  </svg>
);

export const IDENTIDAD_LUDO: Identidad = {
  apoyo: '#ff3bd4',
  Personaje: ({ animo }) => <Ficha cual="rayo" animo={animo} />,
  piezas: [
    <Ficha key="rayo" cual="rayo" animo="normal" />,
    <Ficha key="corazon" cual="corazon" animo="feliz" />,
    <Dado key="dado" />,
    <Ficha key="trebol" cual="trebol" animo="normal" />,
    <Ficha key="luna" cual="luna" animo="feliz" />,
  ],
  lema: juegoDe('ludo').lema,
  salas: ['Ludo sin piedad', 'El dado manda', 'Hoy no me comen', 'Vuelta y a casa', 'Revancha en el tablero'],
  frases: {
    cargando: ['Despertando a las fichas…', 'Soplando el dado…', 'Desdoblando el tablero…'],
    creando: ['Pintando las cuatro casas…', 'Escondiendo los cincos…', 'Repartiendo colores…'],
    entrando: ['Sacando tu ficha…', 'Buscándote una casa…', 'Rogando por un seis…'],
  },
  consejos: [
    'Con un 6 sacas una ficha y tiras otra vez.',
    'Comer una ficha te da otro tiro. Llegar a la meta, también.',
    'Tres 6 seguidos y pierdes el turno.',
    'En una casilla con estrella no te pueden comer.',
    'Dos fichas tuyas juntas se cuidan entre ellas.',
  ],
};
