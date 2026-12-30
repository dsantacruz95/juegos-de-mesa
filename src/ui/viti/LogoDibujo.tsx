// «Los Juegos de Viti»: letra gorda de cartel con focos, el tubo de neón y Viti saliendo de la V. Todo en trazos.
// Va en capas, una sobre otra: así lo que se mueve (Viti y los focos) solo cambia `transform` y `opacity`.
// Aquí no se importan estilos: el HTML de la espera y la 404 se dibuja al construir (`arranque.ts`).
import { useId, type ReactNode } from 'react';
import { Cabeza, Mano } from './Cabeza';

const TINTA = '#16042b';
const V = 'M-4-132C16-127 34-127 54-132C62-100 74-68 93-40C112-68 124-100 132-132C152-127 170-127 190-132C170-84 146-36 116 6C100 2 86 2 70 6C40-36 16-84-4-132Z';
const I = 'M-3-106C14-102 30-102 47-106C41-70 41-36 47 2C30-2 14-2-3 2C3-36 3-70-3-106Z';
const T = 'M-4-108C30-102 76-102 110-108C107-95 107-82 110-66C100-72 88-75 75-75C72-48 74-22 80 2C62-2 44-2 26 2C32-22 34-48 31-75C18-75 6-72-4-66C-1-82-1-95-4-108Z';
const LUCES_I = [[22, -88], [22, -65], [22, -42], [22, -19]];
/** Letra, dónde va, cuánto se inclina y sus focos. */
const PALABRA = [
  [V, 0, 0, 0, [[26, -112], [38, -86], [52, -61], [69, -37], [93, -12], [117, -37], [134, -61], [148, -86], [160, -112]]],
  [I, 192, -2, -3, LUCES_I],
  [T, 252, 0, 2, [[16, -89], [53, -89], [90, -89], [53, -64], [53, -41], [53, -18]]],
  [I, 372, -4, 5, LUCES_I],
] as const;
const lugar = (x: number, y: number, giro: number) => `translate(${x} ${y}) rotate(${giro} 23 -53)`;

/** «Los Juegos de» en letra suelta: ancho y trazo de cada letra, sobre la línea base. */
const TUBO: Record<string, [number, string]> = {
  L: [50, 'M14-90C8-60 8-30 8-4C22-8 36-8 48 0'],
  o: [58, 'M30-60C8-60 2-40 4-24C6-6 18 1 30 0C48-1 56-18 54-36C52-52 44-60 30-60C38-48 48-48 58-54'],
  s: [44, 'M40-52C30-64 10-60 9-46C8-31 40-32 39-14C38 2 14 4 3-9'],
  J: [56, 'M20-88C32-92 44-92 56-90M44-90C46-60 46-30 42 0C38 24 10 26 4 8C0-6 20-14 50-16'],
  u: [56, 'M6-58C4-40 2-22 6-10C12 6 36 2 46-20M48-58C46-40 44-20 47-6C49 0 53 0 56-4'],
  e: [50, 'M7-28C24-26 42-34 40-48C38-62 18-62 10-46C0-26 6 2 26 1C38 0 46-8 50-16'],
  g: [56, 'M46-50C36-64 12-60 6-38C0-14 14 2 28-3C40-8 46-26 48-56C50-26 50-4 44 14C38 32 10 30 8 16C7 6 30-2 56-8'],
  d: [58, 'M44-48C34-62 12-58 6-36C0-12 14 4 28-1C42-6 48-30 52-92C50-60 46-26 48-8C49 0 55 0 58-4'],
};
const { letras: LETRAS, ancho: ANCHO_TUBO } = (() => {
  let x = 0;
  const letras: [number, string][] = [];
  for (const c of 'Los Juegos de') {
    const letra = TUBO[c];
    if (!letra) x += 20;
    else {
      letras.push([x, letra[1]]);
      x += letra[0] + 2;
    }
  }
  return { letras, ancho: x - 2 };
})();

function Tubo() {
  const trazos = LETRAS.map(([x, d]) => <path key={x} d={d} transform={`translate(${x} 0)`} />);
  const capa = (color: string, grosor: number, opacidad = 1) => (
    <g fill="none" stroke={color} strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" opacity={opacidad}>
      {trazos}
    </g>
  );
  return (
    <>
      {capa('#22e6ff', 30, 0.12)}
      {capa('#22e6ff', 21, 0.28)}
      {capa(TINTA, 17)}
      {capa('#22e6ff', 11.5)}
      {capa('#eafdff', 4.5)}
    </>
  );
}

/** VITI con sus contornos apilados. Ocupa unos 420 × 140 desde (0, -132). */
function Palabra({ contornos }: { contornos: 2 | 3 }) {
  const id = useId();
  const capa = (color: string, grosor: number, dy = 0) => (
    <use href={`#${id}l`} y={dy} fill={color} stroke={color} strokeWidth={grosor} />
  );
  return (
    <>
      <defs>
        <g id={`${id}l`} strokeLinejoin="round">
          {PALABRA.map(([d, x, y, giro]) => (
            <path key={x} d={d} transform={lugar(x, y, giro)} />
          ))}
        </g>
        <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="0" y1="-132" x2="0" y2="6">
          <stop offset="0" stopColor="#fff56b" />
          <stop offset="0.48" stopColor="#ffc21a" />
          <stop offset="1" stopColor="#ff7a1a" />
        </linearGradient>
      </defs>
      {contornos > 2 && (
        <>
          {capa('#22e6ff', 38, 7)}
          {capa(TINTA, 31, 6)}
        </>
      )}
      {capa('#a10b78', 23, 9)}
      {capa('#ff2fb4', 23)}
      {capa(TINTA, 10)}
      <use href={`#${id}l`} fill={`url(#${id}g)`} />
    </>
  );
}

/** `completo`: el de la portada, con la línea chica encima. `linea`: en una sola fila. `compacto`: solo VITI. */
export type Forma = 'completo' | 'linea' | 'compacto';

const X_LINEA = Math.round(ANCHO_TUBO + 44);
const CAJAS: Record<Forma, readonly [number, number, number, number]> = {
  completo: [-28, -246, 492, 282],
  linea: [-14, -246, X_LINEA + 456, 282],
  compacto: [-26, -238, 474, 272],
};

export interface PropsDeLogo {
  forma?: Forma;
  riendo?: boolean;
}

export function LogoDibujo({ forma = 'completo', riendo = false, clases = {} }: PropsDeLogo & { clases?: Readonly<Record<string, string>> }) {
  const [vx, vy, ancho, alto] = CAJAS[forma];
  const x0 = forma === 'linea' ? X_LINEA : 0;
  const capa = (hijos: ReactNode, clase = '') => (
    <svg className={clase} viewBox={`${vx} ${vy} ${ancho} ${alto}`} aria-hidden="true" focusable="false">
      {hijos}
    </svg>
  );
  const punto = (x: number, y: number) => `${(((x + x0 - vx) / ancho) * 100).toFixed(2)}% ${(((y - vy) / alto) * 100).toFixed(2)}%`;
  // Viti se ve sobre el borde de arriba y dentro del hueco de la V: al bajar, se esconde en ella.
  const hueco = [[-80, -330], [250, -330], [250, -132], [132, -132], [93, -40], [54, -132], [-80, -132]].map(([x, y]) => punto(x!, y!));
  const cabeza = (clase: string | undefined, gesto: Parameters<typeof Cabeza>[0]) =>
    capa(
      <g transform={`translate(${x0 + 35} -222) scale(1.16)`}>
        <Cabeza {...gesto} />
      </g>,
      clase,
    );
  return (
    <span
      className={`${clases.logo ?? ''} ${riendo ? (clases.riendo ?? '') : ''}`}
      style={{ aspectRatio: `${ancho} / ${alto}` }}
      role="img"
      aria-label="Los Juegos de Viti"
    >
      {capa(
        <>
          {forma === 'linea' && (
            <g transform="translate(0 -26) rotate(-3)">
              <Tubo />
            </g>
          )}
          <g transform={`translate(${x0} 0)`}>
            <Palabra contornos={forma === 'compacto' ? 2 : 3} />
          </g>
          {forma === 'completo' && (
            <g transform={`translate(172 -146) rotate(-5) scale(${(296 / ANCHO_TUBO).toFixed(3)})`}>
              <Tubo />
            </g>
          )}
        </>,
      )}
      {forma !== 'compacto' &&
        [0, 1, 2].map((turno) => (
          <svg key={turno} className={clases.focos} viewBox={`${vx} ${vy} ${ancho} ${alto}`} aria-hidden="true" focusable="false">
            {PALABRA.map(([, x, y, giro, luces]) => (
              <g key={x} transform={lugar(x0 + x, y, giro)}>
                {luces.map(([cx, cy], i) =>
                  i % 3 === turno ? (
                    <g key={i}>
                      <circle cx={cx} cy={cy} r={6.2} fill="#c25a00" opacity={0.55} />
                      <circle cx={cx} cy={cy} r={5} fill="#fffbe0" />
                    </g>
                  ) : null,
                )}
              </g>
            ))}
          </svg>
        ))}
      <span className={clases.hueco} style={{ clipPath: `polygon(${hueco.join(',')})` }}>
        <span className={clases.asoma}>
          {cabeza(clases.quieto, { ojos: 'guino', boca: 'picaro', cejas: 'picaro' })}
          {cabeza(clases.risa, { ojos: 'risa', boca: 'risa' })}
        </span>
      </span>
      {capa(
        [
          [24, -8],
          [162, 8],
        ].map(([x, giro]) => (
          <g key={x} transform={`translate(${x0 + x!} -134) rotate(${giro}) scale(1.12)`}>
            <Mano />
          </g>
        )),
      )}
    </span>
  );
}
