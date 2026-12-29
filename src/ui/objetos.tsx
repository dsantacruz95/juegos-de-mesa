// Lo que acompaña al personaje cuando algo no salió: dice de un vistazo qué pasó. Lienzo de 100 × 100.
import type { ReactNode } from 'react';

const TINTA = '#0b0718';

const Lienzo = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

export type Objeto = 'puerta' | 'maleta' | 'lupa' | 'cable' | 'lleno' | 'reloj' | 'candado' | 'pantallas' | 'mano';

export const OBJETOS: Record<Objeto, ReactNode> = {
  // Cerrada y con su letrero colgado.
  puerta: (
    <Lienzo>
      <path d="M22 94V14q0-8 8-8h40q8 0 8 8v80Z" fill="#7a3f1d" stroke={TINTA} strokeWidth="5" />
      <path d="M33 18h34v24H33ZM33 66h34v18H33Z" fill="#a65a2a" stroke={TINTA} strokeWidth="3" />
      <circle cx="69" cy="55" r="4.5" fill="#ffc93b" stroke={TINTA} strokeWidth="2.5" />
      <path d="M50 38 34 52M50 38l16 14" fill="none" stroke="#f4f2ff" strokeWidth="2.5" />
      <path d="M26 51h48v17H26Z" fill="#ff4d6a" stroke={TINTA} strokeWidth="3" />
      <path d="M36 59.500h28" stroke="#fff" strokeWidth="5" />
    </Lienzo>
  ),
  maleta: (
    <Lienzo>
      <path d="M36 30V18q0-6 6-6h16q6 0 6 6v12" fill="none" stroke={TINTA} strokeWidth="11" />
      <path d="M36 30V18q0-6 6-6h16q6 0 6 6v12" fill="none" stroke="#ffc93b" strokeWidth="5" />
      <rect x="10" y="28" width="80" height="60" rx="12" fill="#2f9bf0" stroke={TINTA} strokeWidth="5" />
      <path d="M28 30v56M72 30v56" stroke="#0b2a78" strokeWidth="7" />
      <path d="M44 48l12 12m0-12-12 12" stroke="#fff" strokeWidth="5" />
      <path d="M18 40q1-5 5-5" fill="none" stroke="#fff" strokeWidth="4" opacity=".7" />
    </Lienzo>
  ),
  lupa: (
    <Lienzo>
      <path d="M62 62 88 90" stroke={TINTA} strokeWidth="20" />
      <path d="M64 64 87 89" stroke="#ff8a3b" strokeWidth="11" />
      <circle cx="42" cy="42" r="31" fill="rgb(143 233 255 / 35%)" stroke={TINTA} strokeWidth="13" />
      <circle cx="42" cy="42" r="31" fill="none" stroke="#f4f2ff" strokeWidth="6" />
      <path d="M33 35q0-9 9-9t9 8q0 6-9 10v4" fill="none" stroke="#fff" strokeWidth="6" />
      <circle cx="42" cy="59" r="3.800" fill="#fff" />
      <path d="M22 38q3-13 14-17" fill="none" stroke="#fff" strokeWidth="4" opacity=".8" />
    </Lienzo>
  ),
  // El enchufe se salió.
  cable: (
    <Lienzo>
      <path d="M4 78q16 14 24-2t14-14" fill="none" stroke={TINTA} strokeWidth="12" />
      <path d="M4 78q16 14 24-2t14-14" fill="none" stroke="#b9b4da" strokeWidth="6" />
      <path d="m36 44 22 22-6 6q-8 8-19-3t-3-19Z" fill="#f4f2ff" stroke={TINTA} strokeWidth="4.500" />
      <path d="m44 40 9-9M62 58l9-9" stroke={TINTA} strokeWidth="9" />
      <path d="m45 39 8-8M63 57l8-8" stroke="#ffc93b" strokeWidth="4.500" />
      <path d="M66 18 72 6M82 34l12-6M76 22 88 11" stroke="#ff4d6a" strokeWidth="5" />
    </Lienzo>
  ),
  // Un sillón sin sitio.
  lleno: (
    <Lienzo>
      <path d="M16 50V30q0-12 12-12h44q12 0 12 12v20" fill="#6b2bd9" stroke={TINTA} strokeWidth="5" />
      <circle cx="33" cy="40" r="12" fill="#22e6ff" stroke={TINTA} strokeWidth="3.500" />
      <circle cx="67" cy="40" r="12" fill="#b6ff3b" stroke={TINTA} strokeWidth="3.500" />
      <circle cx="50" cy="35" r="13" fill="#ff3bd4" stroke={TINTA} strokeWidth="3.500" />
      <path d="M46 34v1M54 34v1M29 39v1M37 39v1M63 39v1M71 39v1" stroke={TINTA} strokeWidth="4" />
      <path d="M8 50q0-8 8-8t8 8v8h52v-8q0-8 8-8t8 8v28q0 6-6 6H14q-6 0-6-6Z" fill="#8f52ff" stroke={TINTA} strokeWidth="5" />
      <path d="M20 86v7M80 86v7" stroke={TINTA} strokeWidth="7" />
    </Lienzo>
  ),
  reloj: (
    <Lienzo>
      <path d="M26 12h48q0 24-17 38q17 14 17 38H26q0-24 17-38q-17-14-17-38Z" fill="rgb(143 233 255 / 30%)" stroke={TINTA} strokeWidth="11" />
      <path d="M26 12h48q0 24-17 38q17 14 17 38H26q0-24 17-38q-17-14-17-38Z" fill="none" stroke="#f4f2ff" strokeWidth="4" />
      <path d="M35 30h30q-4 9-15 17q-11-8-15-17ZM33 84q3-14 17-17t17 17Z" fill="#ffc93b" />
      <path d="M50 47v18" stroke="#ffc93b" strokeWidth="3" />
      <path d="M18 9h64M18 91h64" stroke={TINTA} strokeWidth="14" />
      <path d="M18 9h64M18 91h64" stroke="#ff8a3b" strokeWidth="7" />
    </Lienzo>
  ),
  candado: (
    <Lienzo>
      <path d="M29 46V32a21 21 0 0 1 42 0v14" fill="none" stroke={TINTA} strokeWidth="17" />
      <path d="M29 46V32a21 21 0 0 1 42 0v14" fill="none" stroke="#f4f2ff" strokeWidth="8" />
      <rect x="15" y="42" width="70" height="50" rx="13" fill="#ffc93b" stroke={TINTA} strokeWidth="5" />
      <path d="M50 58a7 7 0 0 1 4 12l3 11H43l3-11a7 7 0 0 1 4-12Z" fill={TINTA} />
      <path d="M24 56q0-6 6-6" fill="none" stroke="#fff" strokeWidth="5" opacity=".8" />
    </Lienzo>
  ),
  pantallas: (
    <Lienzo>
      <rect x="6" y="12" width="68" height="48" rx="8" fill="#12102a" stroke={TINTA} strokeWidth="10" />
      <rect x="6" y="12" width="68" height="48" rx="8" fill="#221d55" stroke="#22e6ff" strokeWidth="4.500" />
      <path d="M28 72h24" stroke="#22e6ff" strokeWidth="6" />
      <rect x="56" y="34" width="36" height="58" rx="8" fill="#221d55" stroke={TINTA} strokeWidth="10" />
      <rect x="56" y="34" width="36" height="58" rx="8" fill="#3b2285" stroke="#ff3bd4" strokeWidth="4.500" />
      <path d="M22 36h22m-8-8 8 8-8 8" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="m66 63 6 6 11-12" fill="none" stroke="#b6ff3b" strokeWidth="6" />
    </Lienzo>
  ),
  // Un saludo: algo terminó, pero bien.
  mano: (
    <Lienzo>
      <path
        d="M30 56 18 36q-3-6 2-9t9 2l10 16-9-24q-2-7 4-9t9 4l9 24-3-26q0-7 6-7t7 6l3 28 5-18q2-6 8-4t4 9L74 62q-5 28-26 28T30 56Z"
        fill="#ffc93b"
        stroke={TINTA}
        strokeWidth="5"
      />
      <path d="M8 58q2 12 10 20M92 40q2 10-2 20" fill="none" stroke="#22e6ff" strokeWidth="5" />
    </Lienzo>
  ),
};
