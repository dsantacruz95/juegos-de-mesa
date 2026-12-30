// Viti para la marca: los trazos de su carta, con ojos, cejas y boca que se pueden cambiar. Van dentro de un <svg>.
import { useId } from 'react';
import { BRILLO, CABEZA, CACHETES, FLEQUILLO, NARIZ, OREJAS, PELO, PIEL_LUZ, RISA, RULO, SONRISA, dientes, encia } from './trazos';

const TINTA = '#0b0718';
const HALO = '#ffc46b';

const CEJAS = {
  normal: ['M28 35q6-4 12-1M60 34q6-3 12 1', 2.6],
  picaro: ['M26 34q7-6 15-1M59 30q8-7 16 0', 3],
  alto: ['M25 31q8-7 16-3M59 28q8-4 16 3', 3],
  triste: ['M26 39q7-7 15-4M59 35q8 0 15 7', 3.2],
} as const;

const BOCAS = {
  sonrisa: [SONRISA, 74],
  risa: [RISA, 78],
  picaro: ['M32 66Q52 68 72 59Q72 85 52 86Q35 86 32 66Z', 74],
  triste: ['M36 83Q31 63 50 63Q69 63 64 83Q50 75 36 83Z', 73],
} as const;

function Ojo({ x, y, r, p, dx, dy }: { x: number; y: number; r: number; p: number; dx: number; dy: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={TINTA} strokeWidth={1.8} />
      <circle cx={x + dx} cy={y + dy} r={p} fill={TINTA} />
      <circle cx={x + dx + p * 0.35} cy={y + dy - p * 0.4} r={p * 0.38} fill="#fff" />
      <circle cx={x + dx - p * 0.4} cy={y + dy + p * 0.4} r={p * 0.18} fill="#fff" />
    </g>
  );
}

const par = (y: number, r: number, dx: number, dy: number) => (
  <>
    <Ojo x={35} y={y} r={r} p={6} dx={dx} dy={dy} />
    <Ojo x={65} y={y} r={r} p={6} dx={-dx} dy={dy} />
  </>
);
const curva = (d: string) => <path d={d} fill="none" stroke={TINTA} strokeWidth={4.4} />;

const OJOS = {
  normal: par(47, 8.5, 0.6, 0.4),
  arriba: par(46, 9.2, 0.4, -2.6),
  abajo: par(47, 9.2, 0.4, 2.6),
  guino: (
    <>
      <Ojo x={35} y={46} r={10.5} p={7} dx={1} dy={0} />
      {curva('M57 49q9-10 18-1')}
    </>
  ),
  risa: curva('M26 49q9-12 18 0M56 49q9-12 18 0'),
};

export interface Gesto {
  ojos?: keyof typeof OJOS;
  boca?: keyof typeof BOCAS;
  cejas?: keyof typeof CEJAS;
}

function Piel({ id }: { id: string }) {
  return (
    <radialGradient id={id} cx="0.38" cy="0.3" r="0.8">
      <stop offset="0" stopColor={PIEL_LUZ[0]} />
      <stop offset="0.55" stopColor={PIEL_LUZ[1]} />
      <stop offset="1" stopColor={PIEL_LUZ[2]} />
    </radialGradient>
  );
}

/** La cabeza completa, en 100 × 100. */
export function Cabeza({ ojos = 'normal', boca = 'sonrisa', cejas = 'normal' }: Gesto) {
  const id = useId();
  const [ceja, grosor] = CEJAS[cejas];
  const [labios, y] = BOCAS[boca];
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <Piel id={`${id}p`} />
        <clipPath id={`${id}b`}>
          <path d={labios} />
        </clipPath>
      </defs>
      <path d={CABEZA} fill="none" stroke={HALO} strokeWidth={9.6} opacity={0.13} />
      <path d={CABEZA} fill="none" stroke={HALO} strokeWidth={5.5} opacity={0.3} />
      <path d={CABEZA} fill={`url(#${id}p)`} stroke={HALO} strokeWidth={2.4} />
      <path d={OREJAS} fill="none" stroke="#b8683c" strokeWidth={2} />
      <path d={FLEQUILLO} fill={PELO} />
      <path d={RULO} fill="none" stroke={PELO} strokeWidth={3.6} />
      <path d={BRILLO} fill="none" stroke="#fff" strokeWidth={4.5} opacity={0.55} />
      <path d={ceja} fill="none" stroke={PELO} strokeWidth={grosor} />
      {OJOS[ojos]}
      <path d={CACHETES} fill="#ff6f8f" opacity={0.5} />
      <path d={NARIZ} fill="none" stroke="#a85a34" strokeWidth={2.4} />
      <path d={labios} fill="#6b0f2c" />
      <g clipPath={`url(#${id}b)`}>
        <path d={encia(y)} fill="#ff8fa6" />
        <path d={dientes(y)} fill="#fff" stroke="#cdbfe0" strokeWidth={0.9} />
      </g>
      <path d={labios} fill="none" stroke={TINTA} strokeWidth={2.6} />
    </g>
  );
}

/** Mano que se agarra de un borde: el borde pasa por y = 0 y los dedos cuelgan. 34 de ancho, centrada en x = 0. */
export function Mano() {
  const id = useId();
  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      <defs>
        <Piel id={id} />
      </defs>
      <path d="M-17 7C-18-7-10-11 0-11C10-11 18-7 17 7Z" fill={PIEL_LUZ[1]} stroke={HALO} strokeWidth={2.2} />
      {[
        [-16.5, 1, 14],
        [-8.2, -0.5, 17.5],
        [0.4, -0.5, 17],
        [8.8, 1, 13.5],
      ].map(([x, y, alto]) => (
        <rect key={x} x={x} y={y} width={8} height={alto} rx={4} fill={`url(#${id})`} stroke="#b8683c" strokeWidth={1.5} />
      ))}
      <path d="M-9-6q4-2.500 9-2.500" fill="none" stroke="#fff" strokeWidth={2.4} opacity={0.6} />
    </g>
  );
}
