// Caras de letrero de neón, comunes a Ocho locos y Ludo.
// Por la red viaja el número, así que el orden no cambia.
import type { ReactNode } from 'react';
import type { Cara as CaraDeEmote } from './Emotes';

const TINTA = '#0b0620';

interface Lampara {
  neon: string;
  /** Centro y borde del vidrio. */
  vidrio: [string, string];
}
const LAMPARAS = {
  ambar: { neon: '#ffd24a', vidrio: ['#ffb52e', '#8a3b00'] },
  cian: { neon: '#5df0ff', vidrio: ['#2bb6f5', '#0a2f7a'] },
  fucsia: { neon: '#ff7ae6', vidrio: ['#ef2fb4', '#5a0757'] },
  lima: { neon: '#c9ff5a', vidrio: ['#74c91b', '#17460a'] },
  rojo: { neon: '#ff7a8c', vidrio: ['#ff3355', '#6b0724'] },
  violeta: { neon: '#c3a4ff', vidrio: ['#8a55ff', '#2a1180'] },
} satisfies Record<string, Lampara>;
type Color = keyof typeof LAMPARAS;

const linea = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Tinta = ({ d, g = 5 }: { d: string; g?: number }) => <path d={d} {...linea} stroke={TINTA} strokeWidth={g} />;
const Luz = ({ d, color = '#fff', g = 4 }: { d: string; color?: string; g?: number }) => (
  <g {...linea} stroke={color}>
    <path d={d} strokeWidth={g * 2.4} opacity="0.28" />
    <path d={d} strokeWidth={g} />
  </g>
);

/** El vidrio encendido: halo, aro y brillo. */
function Cara({ dibujo, color, children, detras }: { dibujo: string; color: Color; children: ReactNode; detras?: ReactNode }) {
  const { neon } = LAMPARAS[color];
  return (
    <symbol id={`ne-${dibujo}`} viewBox="0 0 100 100" overflow="visible">
      {detras}
      <circle cx="50" cy="52" r="41" fill="none" stroke={neon} strokeWidth="11" opacity="0.18" />
      <circle cx="50" cy="52" r="41" fill="none" stroke={neon} strokeWidth="7" opacity="0.35" />
      <circle cx="50" cy="52" r="41" fill={`url(#ne-v-${color})`} stroke={neon} strokeWidth="3" />
      <path d="M22 41Q27 24 43 19" {...linea} stroke="#fff" strokeWidth="5" opacity="0.6" />
      {children}
    </symbol>
  );
}

function Ojo({ x, y, r, p = r * 0.5, dx = 0, dy = 0 }: { x: number; y: number; r: number; p?: number; dx?: number; dy?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={TINTA} strokeWidth="2.5" />
      <circle cx={x + dx} cy={y + dy} r={p} fill={TINTA} />
      <circle cx={x + dx + p * 0.35} cy={y + dy - p * 0.4} r={p * 0.36} fill="#fff" />
    </>
  );
}

const CORAZON = 'M0 -7C4 -14 15 -12 14 -3C13 5 5 9 0 14C-5 9 -13 5 -14 -3C-15 -12 -4 -14 0 -7Z';
const LAGRIMA = 'M0 -9C4 -3 7 1 7 5A7 7 0 0 1 -7 5C-7 1 -4 -3 0 -9Z';
const Lagrima = ({ x, y, giro = 0, s = 1 }: { x: number; y: number; giro?: number; s?: number }) => (
  <path d={LAGRIMA} transform={`translate(${x} ${y}) rotate(${giro}) scale(${s})`} fill="#8ff3ff" stroke="#fff" strokeWidth="1.6" />
);

export function DefinicionesNeon() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: 'absolute' }}>
      <defs>
        {Object.entries(LAMPARAS).map(([nombre, { vidrio }]) => (
          <radialGradient key={nombre} id={`ne-v-${nombre}`} cx="0.36" cy="0.28" r="0.85">
            <stop offset="0" stopColor={vidrio[0]} />
            <stop offset="1" stopColor={vidrio[1]} />
          </radialGradient>
        ))}
      </defs>

      <Cara dibujo="risa" color="ambar">
        <Tinta d="M23 45Q32 33 41 45M59 45Q68 33 77 45" g={5.5} />
        <path d="M24 54Q50 62 76 54C77 77 64 86 50 86S23 77 24 54Z" fill={TINTA} />
        <path d="M27 56.500Q50 64 73 56.500L72 63Q50 69 28 63Z" fill="#fff" />
        <path d="M34 79Q42 69 50 73T66 79Q58 86 50 86T34 79Z" fill="#ff4f8b" />
        <Lagrima x={11} y={54} giro={35} s={1.250} />
        <Lagrima x={89} y={54} giro={-35} s={1.250} />
      </Cara>

      <Cara dibujo="llanto" color="cian">
        <path d="M22 50h15v41q-8-4-13-10ZM63 50h15l-2 31q-5 6-13 10Z" fill="#bff8ff" opacity="0.95" />
        <Tinta d="M20 34L38 28M80 34L62 28" g={5} />
        <Tinta d="M19 48Q29 57 40 48M60 48Q71 57 81 48" g={5} />
        <path d="M38 78Q50 58 62 78Q50 86 38 78Z" fill={TINTA} />
        <path d="M43 78q7-6 14 0q-7 5-14 0Z" fill="#ff4f8b" />
        <Lagrima x={14} y={93} s={0.800} />
        <Lagrima x={86} y={93} s={0.800} />
      </Cara>

      <Cara dibujo="asombro" color="fucsia" detras={<Luz d="M8 24L2 17M20 11L16 3M92 24l6-7M80 11l4-8" color="#ffe45c" />}>
        <Ojo x={33} y={42} r={14.500} p={4.500} />
        <Ojo x={67} y={42} r={14.500} p={4.500} />
        <Tinta d="M20 23Q30 15 41 22M59 22Q70 15 80 23" g={4.500} />
        <ellipse cx="50" cy="76" rx="11" ry="13.500" fill={TINTA} />
        <path d="M42 81q8-7 16 0q-3 8-8 8t-8-8Z" fill="#ff4f8b" />
      </Cara>

      <Cara dibujo="guino" color="lima">
        <Tinta d="M22 46Q31 36 41 46" g={5.500} />
        <Tinta d="M56 28Q67 20 79 30" g={4.500} />
        <Ojo x={67} y={45} r={12} p={5.500} dx={-3} dy={1} />
        <path d="M27 60Q50 76 74 58Q72 82 52 83Q33 83 27 60Z" fill={TINTA} />
        <path d="M50 74C49 84 52 96 61 94C70 92 69 80 65 72Q58 72 50 74Z" fill="#ff4f8b" stroke={TINTA} strokeWidth="2.500" />
        <Tinta d="M58 78l2 9" g={2} />
      </Cara>

      <Cara dibujo="amor" color="rojo" detras={<path d={CORAZON} transform="translate(90 14) rotate(16) scale(.75)" fill="#ff8fc4" stroke="#fff" strokeWidth="2" />}>
        {[31, 69].map((x) => (
          <path key={x} d={CORAZON} transform={`translate(${x} 43) scale(1.120)`} fill="#fff" stroke={TINTA} strokeWidth="2.500" />
        ))}
        {[31, 69].map((x) => (
          <path key={x} d={CORAZON} transform={`translate(${x} 43) scale(.680)`} fill="#ff2f86" />
        ))}
        <path d="M29 64Q50 72 71 64Q68 85 50 85T29 64Z" fill={TINTA} />
        <path d="M38 80Q50 70 62 80Q56 85 50 85T38 80Z" fill="#ff8fb0" />
      </Cara>

      <Cara dibujo="duda" color="violeta" detras={<Luz d="M80 13q1-9 9-8t6 9q-2 4-7 7v5M88 33v.5" color="#ffe45c" g={4} />}>
        <Tinta d="M22 38L42 40M57 27Q67 19 79 29" g={5} />
        <Ojo x={34} y={51} r={10} p={4.500} dx={3} dy={-3} />
        <Ojo x={67} y={46} r={12} p={5} dx={4} dy={-5} />
        <Tinta d="M40 74Q50 66 64 72" g={5} />
        <path d="M22 100C15 90 21 81 30 80L47 75C54 74 55 82 49 84L43 86C52 87 51 95 44 96Q41 101 33 101Z" fill="#fff" stroke={TINTA} strokeWidth="2.800" strokeLinejoin="round" />
      </Cara>

      <Cara
        dibujo="burla"
        color="lima"
        detras={[7, 93].map((x, i) => (
          <path key={x} d="M-7 13L-13 -4M-3 11L-5 -9M3 11L5 -9M7 13L13 -4" transform={`translate(${x} 44) rotate(${i ? 28 : -28})`} {...linea} stroke="#fff" strokeWidth="5" />
        ))}
      >
        <Ojo x={34} y={42} r={11} p={4.500} dx={4} dy={4} />
        <Ojo x={66} y={42} r={11} p={4.500} dx={-4} dy={4} />
        <Tinta d="M22 27Q31 20 42 27M58 27Q69 20 78 27" g={4.500} />
        <path d="M27 60Q50 66 73 60Q70 79 50 79T27 60Z" fill={TINTA} />
        <path d="M39 70C38 84 39 98 51 98S63 84 62 70Q50 74 39 70Z" fill="#ff4f8b" stroke={TINTA} strokeWidth="2.500" />
        <Tinta d="M50.500 75v13" g={2.200} />
      </Cara>

      <Cara
        dibujo="furia"
        color="rojo"
        detras={
          <>
            <path d="M12 20Q2 18 5 9T18 5Q27 0 29 9T24 20ZM88 20Q98 18 95 9T82 5Q73 0 71 9T76 20Z" fill="#fff" opacity="0.92" />
          </>
        }
      >
        <Ojo x={34} y={50} r={10.500} p={4} dx={2} dy={1} />
        <Ojo x={66} y={50} r={10.500} p={4} dx={-2} dy={1} />
        <path d="M18 31L45 43L43 50L17 39ZM82 31L55 43L57 50L83 39Z" fill={TINTA} />
        <path d="M29 68Q50 62 71 68L69 82Q50 88 31 82Z" fill="#fff" stroke={TINTA} strokeWidth="3.500" strokeLinejoin="round" />
        <Tinta d="M30 75.500H70M40 67V84M50 66V85M60 67V84" g={2.400} />
      </Cara>

      <Cara dibujo="sueno" color="violeta" detras={<Luz d="M70 14h11L71 26h11M87 1h8l-7 9h8" color="#8ff3ff" g={3.600} />}>
        <Tinta d="M20 46Q30 55 41 46M59 46Q70 55 80 46" g={5.500} />
        <ellipse cx="51" cy="71" rx="8" ry="9" fill={TINTA} />
        <circle cx="64" cy="70" r="10" fill="#bff8ff" opacity="0.8" stroke="#fff" strokeWidth="2" />
      </Cara>

      <Cara
        dibujo="corona"
        color="ambar"
        detras={<path d="M24 23L18 -5L36 7L50 -10L64 7L82 -5L76 23Q50 13 24 23Z" fill="#ffe45c" stroke="#fff" strokeWidth="2.500" strokeLinejoin="round" />}
      >
        <path d="M14 38H86L84 46C83 58 58 59 53 45H47C42 59 17 58 16 46Z" fill={TINTA} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
        <Luz d="M24 45l8-3M62 45l8-3" g={3} />
        <path d="M28 65Q52 80 74 60Q74 84 53 84Q36 84 28 65Z" fill={TINTA} />
        <path d="M32 68Q52 80 72 64L71 69Q53 84 35 73Z" fill="#fff" />
      </Cara>
    </svg>
  );
}

export const CARAS_NEON: readonly CaraDeEmote[] = [
  { dibujo: 'ne-risa', nombre: 'Muerto de risa', gesto: 'rie' },
  { dibujo: 'ne-llanto', nombre: 'Llorando a mares', gesto: 'llora' },
  { dibujo: 'ne-asombro', nombre: 'Asombrado', gesto: 'salta' },
  { dibujo: 'ne-guino', nombre: 'Guiño con la lengua fuera', gesto: 'ladea' },
  { dibujo: 'ne-amor', nombre: 'Enamorado', gesto: 'late' },
  { dibujo: 'ne-duda', nombre: 'Pensando', gesto: 'ladea' },
  { dibujo: 'ne-burla', nombre: 'Burlón', gesto: 'rie' },
  { dibujo: 'ne-furia', nombre: 'Furioso', gesto: 'tiembla' },
  { dibujo: 'ne-sueno', nombre: 'Dormido', gesto: 'late' },
  { dibujo: 'ne-corona', nombre: 'Con corona', gesto: 'salta' },
];
