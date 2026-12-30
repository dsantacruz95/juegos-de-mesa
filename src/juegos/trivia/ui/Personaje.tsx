// Los siete de la banda y Viti, en 100 × 100 y con el trazo de los de la portada.
import type { ReactNode } from 'react';
import { Cabeza } from '../../../ui/viti/Cabeza';
import type { Casilla } from '../motor';

const TINTA = '#0b0718';

function Ojo({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#fff" strokeWidth="2.4" />
      <g stroke="none">
        <circle cx={x + 1.5} cy={y - 0.5} r={r * 0.55} fill={TINTA} />
        <circle cx={x + 1.5 + r * 0.22} cy={y - 0.5 - r * 0.24} r={r * 0.22} fill="#fff" />
      </g>
    </>
  );
}

const Ojos = ({ x, y, r }: { x: readonly [number, number]; y: number; r: number }) => (
  <>
    <Ojo x={x[0]} y={y} r={r} />
    <Ojo x={x[1]} y={y} r={r} />
  </>
);

/** `a`: la mitad de su ancho. */
const Risa = ({ x, y, a }: { x: number; y: number; a: number }) => (
  <>
    <path d={`M${x - a} ${y}h${2 * a}q0 ${a * 1.35} ${-a} ${a * 1.35}t${-a} ${-a * 1.35}Z`} fill={TINTA} strokeWidth="2" />
    <path d={`M${x - a * 0.5} ${y + a * 0.98}q${a * 0.5} ${-a * 0.6} ${a} 0q${-a * 0.5} ${a * 0.45} ${-a} 0Z`} fill="#ff7d9c" stroke="none" />
  </>
);

const Raya = ({ d, color = TINTA, ancho = 3.2 }: { d: string; color?: string; ancho?: number }) => (
  <path d={d} fill="none" stroke={color} strokeWidth={ancho} />
);

const DIBUJOS: Record<Casilla, ReactNode> = {
  peru: (
    <>
      <path d="M30 88q-9 1-10 8h20ZM70 88q9 1 10 8H60Z" fill="#ffb98a" />
      <path d="M50 28c27 0 41 16 41 36S74 93 50 93 9 84 9 64 23 28 50 28Z" fill="#d98144" />
      <path d="M50 38Q35 48 38 66Q33 88 50 91Q67 88 62 66Q65 48 50 38Z" fill="#fff3e2" stroke="none" />
      <path d="M14 38 4 66l11 6 12-22ZM86 38 96 66l-11 6-12-22Z" fill="#ff4d6a" />
      <Raya d="M9 71v9M91 71v9" color="#ffc93b" ancho={4} />
      <path d="M13 45Q14 10 50 7Q86 10 87 45Q50 33 13 45Z" fill="#ff4d6a" />
      <Raya d="M22 33l7-8 7 7 7-8 7 7 7-7 7 8 7-7 7 8" color="#fff" ancho={3.6} />
      <Raya d="M17 41Q50 29 83 41" color="#ffc93b" ancho={3.6} />
      <circle cx="50" cy="4" r="8" fill="#ffc93b" />
      <Ojos x={[31, 69]} y={59} r={9.5} />
      <ellipse cx="50" cy="69" rx="6" ry="4.300" fill="#ff7d9c" strokeWidth="2.4" />
      <path d="M44.500 77h5.500v8h-3q-2.500 0-2.500-3ZM50 77h5.500v5q0 3-2.500 3H50Z" fill="#fff" strokeWidth="2" />
      <Raya d="M50 73.500v3.500M42 77q8 3 16 0" ancho={2.6} />
      <Raya d="M24 73l-13-2M24 78l-12 3M76 73l13-2M76 78l12 3" ancho={1.8} />
    </>
  ),
  mundo: (
    <>
      <circle cx="29" cy="93" r="6" fill="#4a3f9c" />
      <circle cx="71" cy="93" r="6" fill="#4a3f9c" />
      <Raya d="M36 24V11q0-6 6-6h16q6 0 6 6v13" ancho={11} />
      <Raya d="M36 24V11q0-6 6-6h16q6 0 6 6v13" color="#fff" ancho={4.5} />
      <rect x="10" y="21" width="80" height="69" rx="15" fill="#ffc93b" />
      <g stroke="none">
        <path d="M11.700 70h76.600v5a13 13 0 0 1-13 13.300H24.700a13 13 0 0 1-13-13.300Z" fill="#b8620c" opacity="0.35" />
        <path d="M22 22.700h9v65.600h-9ZM69 22.700h9v65.600h-9Z" fill="#e2701c" />
      </g>
      <Raya d="M23.500 74h6M70.500 74h6" color="#ffe9a8" ancho={4} />
      <circle cx="82" cy="33" r="8" fill="#22e6ff" strokeWidth="2.4" />
      <path d="m82 28.500 1.400 3 3.200.3-2.400 2.200.7 3.200-2.900-1.700-2.900 1.700.7-3.200-2.400-2.200 3.200-.3Z" fill="#fff" stroke="none" />
      <Ojos x={[39, 62]} y={46} r={10.5} />
      <Risa x={50.5} y={61} a={10} />
    </>
  ),
  historia: (
    <>
      <ellipse cx="35" cy="96" rx="9" ry="4.500" fill="#7d4fd0" />
      <ellipse cx="65" cy="96" rx="9" ry="4.500" fill="#7d4fd0" />
      <path d="M23 17H77Q80 41 58 51Q80 61 77 83H23Q20 61 42 51Q20 41 23 17Z" fill="#efe6ff" />
      <path d="M25.500 81.500Q28 68 50 64Q72 68 74.500 81.500Z" fill="#ffc93b" stroke="none" />
      <Raya d="M50 53v14" color="#ffc93b" ancho={4} />
      <Raya d="M28 22q-1 10 5 17" color="#fff" ancho={4} />
      <rect x="14" y="4" width="72" height="15" rx="7" fill="#b07bff" />
      <rect x="14" y="80" width="72" height="14" rx="7" fill="#b07bff" />
      <Raya d="M22 9h30M22 85h30" color="#e2ceff" ancho={3} />
      <Raya d="M30 21q7-4 13 0M57 21q7-4 13 0" color="#fff" ancho={5.5} />
      <Ojos x={[38, 62]} y={32} r={9} />
      <path d="M50 42q-8-7-19 1q8 8 19 3q11 5 19-3q-11-8-19-1Z" fill="#fff" strokeWidth="2.4" />
    </>
  ),
  deporte: (
    <>
      <path d="M18 83h10v11H18ZM40 83h10v11H40ZM64 83h10v11H64ZM82 83h9v10h-9Z" fill="#4a3f9c" />
      <path d="M9 22Q26 12 42 19L45 36Q60 45 78 48Q97 52 96 74L94 80H10Q3 50 9 22Z" fill="#b6ff3b" />
      <path d="M9 74H96q1 11-9 11H16q-8 0-7-11Z" fill="#fff" />
      <ellipse cx="25.500" cy="20.500" rx="16" ry="6" fill="#3d6b00" />
      <path d="m24 46 3.200 6.600 7.300.9-5.400 5 1.400 7.200-6.500-3.600-6.500 3.600 1.400-7.200-5.400-5 7.300-.9Z" fill="#ff3bd4" strokeWidth="2.4" />
      <Raya d="M32 29l9-3M34 37l10-4" color="#fff" ancho={4.5} />
      <Ojos x={[58, 79]} y={43} r={10.5} />
      <Risa x={70} y={60} a={8.5} />
    </>
  ),
  viti: (
    <g stroke="none">
      <Cabeza ojos="guino" boca="risa" cejas="picaro" />
    </g>
  ),
  ciencia: (
    <>
      <path d="M10 8H37V47A13 13 0 0 0 63 47V8H90V52A40 40 0 0 1 10 52Z" fill="#22e6ff" />
      <path d="M10 8H37V25H10ZM63 8H90V25H63Z" fill="#f4f2ff" />
      <path d="M12 58A38.500 38.500 0 0 0 88 58A40 30 0 0 1 12 58Z" fill="#0b6fa8" opacity="0.5" stroke="none" />
      <Raya d="M17 32v18q0 5 1.500 9" color="#fff" ancho={4.5} />
      <path d="M47 4 41 18h7l-4 13 14-17h-7l4-10Z" fill="#ffc93b" strokeWidth="2.6" />
      <Ojos x={[35, 65]} y={65} r={9.5} />
      <Risa x={50} y={74} a={8} />
    </>
  ),
  arte: (
    <>
      <path d="M56 88v17l7-6 7 6V88Z" fill="#ff3bd4" />
      <path d="M22 10H82q8 0 8 8V84q0 8-8 8H22Z" fill="#f4f2ff" />
      <Raya d="M85 20v62" color="#b9b4da" ancho={2} />
      <rect x="10" y="8" width="70" height="82" rx="9" fill="#35f0a0" />
      <path d="M12 17q0-7 7-7h5V88h-5q-7 0-7-7Z" fill="#0d9f68" stroke="none" />
      <Raya d="M34 18h34" color="#0d9f68" ancho={4} />
      <Raya d="M41 25h20" color="#0d9f68" ancho={3} />
      <Ojos x={[39, 64]} y={47} r={10.5} />
      <circle cx="39" cy="47" r="12.500" fill="none" strokeWidth="3.200" />
      <circle cx="64" cy="47" r="12.500" fill="none" strokeWidth="3.200" />
      <Risa x={51.5} y={66} a={9} />
    </>
  ),
  cine: (
    <>
      <path d="M28 92h12v6H28ZM60 92h12v6H60Z" fill="#4a3f9c" />
      <Raya d="M6 50q-6 14 0 28M94 50q6 14 0 28" color="#ffc93b" ancho={4.5} />
      <rect x="13" y="6" width="74" height="88" rx="16" fill="#4f86ff" />
      <path d="M14.700 74h70.600v4a14.300 14.300 0 0 1-14.300 14.300H29a14.300 14.300 0 0 1-14.300-14.300Z" fill="#1d2f9c" opacity="0.45" stroke="none" />
      <Raya d="M22 22q2-9 11-9" color="#fff" ancho={4} />
      <Ojos x={[35, 65]} y={31} r={11.5} />
      <circle cx="50" cy="67" r="20" fill="#cfe0ff" />
      <circle cx="50" cy="67" r="14.500" fill={TINTA} />
      <path d="M40 73q10-11 20 0q-4 7.500-10 7.500T40 73Z" fill="#ff7d9c" stroke="none" />
    </>
  ),
};

/** Solo adorna: su nombre va siempre escrito cerca. */
export function Personaje({ de, className }: { de: Casilla; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="-6 -8 112 116"
      overflow="visible"
      stroke={TINTA}
      strokeWidth="3.500"
      strokeLinejoin="round"
      strokeLinecap="round"
      data-personaje={de}
      aria-hidden="true"
    >
      {DIBUJOS[de]}
    </svg>
  );
}
