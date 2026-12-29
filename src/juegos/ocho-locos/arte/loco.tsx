// El 8 loco: un ocho con el ojo desorbitado arriba y la carcajada abajo. Se dibuja sobre 100 × 140.
import { GLIFO, PINTURA, SIMBOLO, TINTA, Tubo } from './pincel';

/** El contorno del ocho y sus dos huecos, que son la mirada y la boca. */
const CUERPO =
  'M50 25C68 25 77 37 77 49C77 58 73 64 67 68C78 73 84 82 84 93C84 111 68 121 50 121S16 111 16 93C16 82 22 73 33 68C27 64 23 58 23 49C23 37 32 25 50 25Z';

/** Aspas retorcidas que giran alrededor del centro. */
function remolino(aspas: number, giro: number, radio: number, cx = 50, cy = 74): string[] {
  const punto = (a: number, r: number) => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  return Array.from({ length: aspas }, (_, i) => {
    const [a, b] = [i, i + 0.5].map((k) => (k / aspas) * Math.PI * 2);
    return `M${cx} ${cy}Q${punto(a! + giro / 2, radio / 2)} ${punto(a! + giro, radio)}L${punto(b! + giro, radio)}Q${punto(b! + giro / 2, radio / 2)} ${cx} ${cy}Z`;
  });
}
const ASPAS = remolino(8, 1.3, 105);
const NEONES = Object.values(PINTURA).map((p) => p.neon);

export function Remolino() {
  return (
    <>
      <rect x="4" y="4" width="92" height="132" rx="10" fill="#1b0b3f" />
      <g clipPath="url(#ol-recorte)">
        {ASPAS.map((d, i) => (
          <path key={d} d={d} fill={NEONES[i % 4]} opacity={0.42} />
        ))}
        <circle cx="50" cy="74" r="50" fill="url(#ol-hueco)" />
      </g>
    </>
  );
}

function Ojo({ x, y, r, px, py, p }: { x: number; y: number; r: number; px: number; py: number; p: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill="#fff" stroke={TINTA} strokeWidth="2.4" />
      <circle cx={x + px} cy={y + py} r={p} fill={TINTA} />
      <circle cx={x + px + p * 0.35} cy={y + py - p * 0.4} r={p * 0.36} fill="#fff" />
    </>
  );
}

/** Los cuatro mechones, uno de cada color. */
const PELOS = [
  ['M37 30C27 24 22 14 23 4C31 10 40 17 45 26Z', NEONES[0]],
  ['M44 27C39 17 40 7 45 -2C51 7 53 17 52 26Z', NEONES[1]],
  ['M50 26C52 16 58 7 66 2C67 12 64 21 58 28Z', NEONES[2]],
  ['M56 28C62 20 71 14 81 13C78 22 72 29 64 33Z', NEONES[3]],
] as const;

function Mechones() {
  return (
    <g stroke={TINTA} strokeWidth="2.4" strokeLinejoin="round">
      {PELOS.map(([d, color]) => (
        <path key={d} d={d} fill={color} />
      ))}
    </g>
  );
}

function Brazo({ d, mano, color }: { d: string; mano: [number, number]; color: string }) {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={TINTA} strokeWidth="9" />
      <path d={d} stroke={color} strokeWidth="4.6" />
      <circle cx={mano[0]} cy={mano[1]} r="6.4" fill="#fff" stroke={TINTA} strokeWidth="2.4" />
    </g>
  );
}

function Tronco({ furioso }: { furioso?: boolean }) {
  return (
    <>
      <path d={CUERPO} fill="none" stroke="#fff" strokeWidth="13" opacity="0.14" strokeLinejoin="round" />
      <path d={CUERPO} fill="none" stroke="#fff" strokeWidth="8" opacity="0.35" strokeLinejoin="round" />
      <path d={CUERPO} fill={furioso ? 'url(#ol-furia)' : 'url(#ol-iris)'} stroke={TINTA} strokeWidth="3.4" strokeLinejoin="round" />
      {/* Brillos de globo. */}
      <path d="M28 41Q31 33 39 30M22 90Q23 81 30 76" fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" opacity="0.75" />
    </>
  );
}

export function Loco() {
  return (
    <>
      <Brazo d="M20 84C8 80 6 68 11 57" mano={[12, 53]} color={NEONES[1]!} />
      <Brazo d="M80 84C93 82 96 72 91 62" mano={[89, 58]} color={NEONES[3]!} />
      <Pies />
      <Mechones />
      <Tronco />
      {/* Hueco de arriba: la mirada, cada ojo por su lado. */}
      <ellipse cx="50" cy="49" rx="20" ry="15.500" fill={TINTA} />
      <Ojo x={41} y={48} r={12.500} px={-3} py={-3.500} p={5.500} />
      <Ojo x={61} y={51} r={8.500} px={2} py={2.500} p={3.200} />
      {/* Hueco de abajo: la carcajada. */}
      <path d="M30 84Q50 90 70 84C73 101 64 111 50 111S27 101 30 84Z" fill={TINTA} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
      <path d="M33 86Q50 91 67 86L66 92Q50 96 34 92Z" fill="#fff" />
      <path d="M37 105C42 95 58 95 63 105Q57 110.500 50 110.500T37 105Z" fill="#ff4f8b" />
    </>
  );
}

/** Cejas de furia y dientes apretados, con los puños en alto. */
function Bravo() {
  return (
    <>
      <Brazo d="M20 80C10 74 8 60 14 48" mano={[16, 43]} color={NEONES[1]!} />
      <Brazo d="M80 80C90 74 92 60 86 48" mano={[84, 43]} color={NEONES[3]!} />
      <Tronco furioso />
      <ellipse cx="50" cy="49" rx="18" ry="13" fill={TINTA} />
      <Ojo x={39.500} y={50} r={11} px={3} py={1.500} p={4} />
      <Ojo x={60.500} y={50} r={11} px={-3} py={1.500} p={4} />
      <path d="M26 34L47 45L45 50L24 42ZM74 34L53 45L55 50L76 42Z" fill={TINTA} stroke={TINTA} strokeWidth="2" strokeLinejoin="round" />
      <path d="M29 84Q50 79 71 84Q75 102 66 106Q50 110 34 106Q25 102 29 84Z" fill="#fff" stroke={TINTA} strokeWidth="3.400" strokeLinejoin="round" />
      <path d="M29 95H71M39 83V107M50 82V108M61 83V107" stroke={TINTA} strokeWidth="2.200" />
    </>
  );
}

function Pies() {
  return (
    <g stroke={TINTA} strokeWidth="2.4" strokeLinejoin="round">
      <path d="M34 116c-3 6-13 5-15 11q9 4 21 1l3-9Z" fill={NEONES[2]} />
      <path d="M66 116c3 6 13 5 15 11q-9 4-21 1l-3-9Z" fill={NEONES[0]} />
    </g>
  );
}

export type Pose = 'contenta' | 'furiosa' | 'sorprendida' | 'dormida';
export const POSES: readonly Pose[] = ['contenta', 'furiosa', 'sorprendida', 'dormida'];

/** El personaje suelto, sin carta: para los carteles, la espera, las cargas y el final. */
export function Criatura({ pose }: { pose: Pose }) {
  if (pose === 'furiosa') {
    return (
      <>
        <Pies />
        <Mechones />
        <Bravo />
      </>
    );
  }
  if (pose === 'contenta') {
    return (
      <>
        <Brazo d="M20 82C8 76 5 62 11 48" mano={[12, 44]} color={NEONES[1]!} />
        <Brazo d="M80 82C92 76 95 62 89 48" mano={[88, 44]} color={NEONES[3]!} />
        <Pies />
        <Mechones />
        <Tronco />
        <ellipse cx="50" cy="49" rx="20" ry="15.500" fill={TINTA} />
        <path d="M34 53Q41 40 48 53M52 53Q59 40 66 53" fill="none" stroke="#fff" strokeWidth="4.600" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M30 84Q50 90 70 84C73 101 64 111 50 111S27 101 30 84Z" fill={TINTA} stroke={TINTA} strokeWidth="3" strokeLinejoin="round" />
        <path d="M33 86Q50 91 67 86L66 92Q50 96 34 92Z" fill="#fff" />
        <path d="M37 105C42 95 58 95 63 105Q57 110.500 50 110.500T37 105Z" fill="#ff4f8b" />
      </>
    );
  }
  if (pose === 'sorprendida') {
    return (
      <>
        <Pies />
        <g transform="translate(50 26) scale(1.150 1.250) translate(-50 -26)">
          <Mechones />
        </g>
        <Tronco />
        <ellipse cx="50" cy="49" rx="23" ry="16" fill={TINTA} />
        <Ojo x={39.500} y={48} r={11.500} px={0} py={0} p={2.800} />
        <Ojo x={61} y={48} r={11.500} px={0} py={0} p={2.800} />
        <ellipse cx="50" cy="97" rx="12" ry="14" fill={TINTA} />
        <ellipse cx="50" cy="105" rx="7" ry="4.500" fill="#ff4f8b" />
        {/* Las manos a la cara, por delante. */}
        <Brazo d="M20 98C5 96 7 76 20 70" mano={[23, 68]} color={NEONES[1]!} />
        <Brazo d="M80 98C95 96 93 76 80 70" mano={[77, 68]} color={NEONES[3]!} />
      </>
    );
  }
  return (
    <>
      <Brazo d="M20 86C9 92 9 104 17 109" mano={[20, 111]} color={NEONES[1]!} />
      <Brazo d="M80 86C91 92 91 104 83 109" mano={[80, 111]} color={NEONES[3]!} />
      <Pies />
      <g transform="rotate(20 50 27)">
        <Mechones />
      </g>
      <Tronco />
      <ellipse cx="50" cy="49" rx="20" ry="15.500" fill={TINTA} />
      <path d="M34 47Q40.500 55 47 47M53 47Q59.500 55 66 47" fill="none" stroke="#fff" strokeWidth="3.800" strokeLinecap="round" />
      <ellipse cx="50" cy="99" rx="6.500" ry="7.500" fill={TINTA} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        {['M76 22h11l-11 12h11', 'M87 2h8l-8 9h8'].map((d) => (
          <g key={d}>
            <path d={d} stroke={TINTA} strokeWidth="7" />
            <path d={d} stroke="#fff" strokeWidth="3.200" />
          </g>
        ))}
      </g>
    </>
  );
}

/** El bravo del +4, además con cuatro cartas en alto. */
export function LocoBravo() {
  return (
    <>
      <g transform="translate(57 45)">
        {(['fucsia', 'cian', 'lima', 'ambar'] as const).map((color, i) => (
          <g key={color} transform={`rotate(${-33 + i * 24}) translate(0 -25)`}>
            <rect x="-10.500" y="-15" width="21" height="29" rx="4" fill={TINTA} />
            <rect x="-9" y="-13.500" width="18" height="26" rx="3" fill={`url(#ol-${color})`} stroke={PINTURA[color].neon} strokeWidth="1.500" />
            <path d={SIMBOLO[color]} transform="translate(-5.500 -10) scale(.11)" fill="#fff" />
          </g>
        ))}
      </g>
      <g transform="translate(5.500 27) scale(.89)">
        <Bravo />
      </g>
    </>
  );
}

/** El dibujo de fondo del +4. */
export function Estallido() {
  const puntas = 14;
  const d = Array.from({ length: puntas * 2 }, (_, i) => {
    const a = (i / (puntas * 2)) * Math.PI * 2 + 0.1;
    const r = i % 2 ? 40 : 64 + ((i * 7) % 5) * 4;
    return `${i ? 'L' : 'M'}${(50 + Math.cos(a) * r).toFixed(1)} ${(66 + Math.sin(a) * r).toFixed(1)}`;
  }).join('');
  return (
    <>
      <rect x="4" y="4" width="92" height="132" rx="10" fill="#22062e" />
      <g clipPath="url(#ol-recorte)">
        <path d={`${d}Z`} fill="#ff2f6d" opacity="0.5" transform="translate(-8 -10.500) scale(1.160)" />
        <path d={`${d}Z`} fill="#ff9d1c" opacity="0.75" transform="translate(6 8) scale(.88)" />
        <path d={`${d}Z`} fill="#ffe45c" opacity="0.8" transform="translate(16 21) scale(.68)" />
      </g>
    </>
  );
}

/** El reverso: el ocho dormido de neón, con los cuatro símbolos en las esquinas. */
export function Reverso() {
  const esquinas = [
    ['fucsia', 9, 9],
    ['cian', 75, 9],
    ['lima', 9, 115],
    ['ambar', 75, 115],
  ] as const;
  return (
    <>
      <rect x="1.500" y="1.500" width="97" height="137" rx="12" fill={TINTA} stroke="#8d6bff" strokeWidth="2.600" />
      <rect x="6" y="6" width="88" height="128" rx="8" fill="url(#ol-dorso)" />
      <g clipPath="url(#ol-recorte)" fill="none" stroke="#b79bff" strokeWidth="1.300" opacity="0.4">
        {[18, 32, 46, 60, 74, 88].map((r) => (
          <circle key={r} cx="50" cy="70" r={r} strokeDasharray={`${r / 4} ${r / 9}`} />
        ))}
      </g>
      {esquinas.map(([color, x, y]) => (
        <path key={color} d={SIMBOLO[color]} transform={`translate(${x} ${y}) scale(.16)`} fill={PINTURA[color].neon} />
      ))}
      <g transform="translate(17.500 26) scale(1.080)">
        <path d={GLIFO['8']} fill="none" stroke="#ff5fdc" strokeWidth="24" opacity="0.18" />
        <path d={GLIFO['8']} fill="none" stroke="#ff5fdc" strokeWidth="19" opacity="0.35" />
        <Tubo d={GLIFO['8']!} gas="#ff3bd4" grosor={9} />
      </g>
    </>
  );
}

/** El reverso en chico, sin el ocho: al lado de la cantidad se leería como otra cifra. */
export function ReversoMini() {
  return (
    <>
      <rect x="3" y="3" width="94" height="134" rx="14" fill="url(#ol-dorso)" stroke="#b79bff" strokeWidth="6" />
      {NEONES.map((color, i) => (
        <circle key={color} cx={i % 2 ? 65 : 35} cy={i > 1 ? 85 : 55} r="12" fill={color} />
      ))}
    </>
  );
}
