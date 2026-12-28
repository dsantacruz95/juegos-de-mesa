// Órganos simpáticos: la cara va aparte, para que cambie según cómo estén.
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA, Trazo } from './pincel';

/** Los contornos se comparten con los emotes, que les ponen otra cara. */
export const CONTORNOS = {
  corazon: 'M50 32C57 19 75 17 85 26C96 37 95 56 82 70C71 82 58 89 50 93C42 89 29 82 18 70C5 56 4 37 15 26C25 17 43 19 50 32Z',
  estomago: 'M44 23C50 30 60 30 70 27C88 24 96 40 92 57C87 79 68 91 48 91C32 91 17 81 21 69C25 58 38 70 43 58C47 48 34 30 44 23Z',
  cerebro: 'M50 17C59 7 75 10 78 21C90 21 97 34 91 43C99 51 96 68 83 70C80 82 65 86 56 78C53 82 47 82 44 78C35 86 20 82 17 70C4 68 1 51 9 43C3 34 10 21 22 21C25 10 41 7 50 17Z',
  hueso: 'M28 36H72C74 24 92 22 95 34C97 42 91 46 87 50C92 54 97 58 95 68C92 80 74 80 72 68H28C26 80 8 80 5 68C3 58 8 54 13 50C9 46 3 42 5 34C8 22 26 24 28 36Z',
};

function Corazon() {
  return (
    <Dibujo id="bx-organo-rojo">
      <Neon d="M34 27V13q7-5 14 0v16ZM56 28q-1-17 16-19l4 10q-9 0-8 12Z" color={NEON.rojo} relleno="#a3123a" />
      <Neon d={CONTORNOS.corazon} color={NEON.rojo} relleno="url(#bx-rojo)" />
      <Brillo d="M16 45q0-13 13-18" grosor={5} />
      <Trazo d="M12 71h21l5-6l6 17l7-20l6 13l4-4h27" color="#ffe3e8" grosor={2.6} />
    </Dibujo>
  );
}

function Estomago() {
  return (
    <Dibujo id="bx-organo-verde">
      <Neon d="M46 34L42 7q9-5 17 1l1 24Z" color={NEON.verde} relleno="#2f8a1c" />
      <Neon d="M28 72C17 70 6 78 6 90q8 5 15 0c0-6 5-7 12-6Z" color={NEON.verde} relleno="#2f8a1c" />
      <Neon d={CONTORNOS.estomago} color={NEON.verde} relleno="url(#bx-verde)" />
      <Brillo d="M70 34q14 2 15 17" grosor={5} />
      <Neon d="M9 30a7 7 0 1 0 14 0a7 7 0 1 0-14 0ZM23 49a5 5 0 1 0 10 0a5 5 0 1 0-10 0ZM22 13a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0Z" color={NEON.verde} grosor={1.6} />
      <circle cx={34} cy={80} r={3} fill="#f2ffcf" opacity={0.8} />
      <circle cx={84} cy={67} r={2.4} fill="#f2ffcf" opacity={0.8} />
    </Dibujo>
  );
}

function Cerebro() {
  return (
    <Dibujo id="bx-organo-azul">
      <Neon d="M55 76q3 12-1 18q9 2 14-3q-1-8 3-14Z" color={NEON.azul} relleno="#0f4aa0" />
      <Neon d={CONTORNOS.cerebro} color={NEON.azul} relleno="url(#bx-azul)" />
      {/* Surcos de un solo trazo por lado. */}
      <Trazo d="M50 18q-6 8 1 15t-2 12M22 22q-3 10 8 10t7 10M10 43q10-4 11 6t11 6M78 22q3 10-8 10t-7 10M90 43q-10-4-11 6t-11 6M18 69q6-8 13-1M82 69q-6-8-13-1" color="#0b2a78" grosor={3.4} />
      <Brillo d="M16 34q3-6 10-7M58 15q8-3 14 3" />
    </Dibujo>
  );
}

function Hueso() {
  return (
    <Dibujo id="bx-organo-amarillo">
      <g transform="rotate(-38 50 52)">
        <Neon d={CONTORNOS.hueso} color={NEON.amarillo} relleno="url(#bx-amarillo)" />
        <Brillo d="M11 35q3-6 9-5M34 41h30" grosor={4} />
        <circle cx={85} cy={67} r={2.5} fill="#fff6c2" opacity={0.8} />
      </g>
      <path d="M36 11q1.500 7 8 8q-6.500 1.500-8 8q-1.500-6.500-8-8q6.500-1 8-8ZM83 68q1 6 7 7q-6 1-7 7q-1-6-7-7q6-1 7-7Z" fill="#fff6c2" />
    </Dibujo>
  );
}

/** Una sola masa abultada partida en cuatro cuadrantes, uno de cada color. */
function Multi() {
  const contorno = 'M50 15C55 4 73 4 77 16C90 13 98 28 90 37C101 44 99 62 89 66C97 77 86 92 73 87C70 98 55 98 50 90C45 98 30 98 27 87C14 92 3 77 11 66C1 62-1 44 10 37C2 28 10 13 23 16C27 4 45 4 50 15Z';
  return (
    <Dibujo id="bx-organo-multi">
      <clipPath id="bx-masa">
        <path d={contorno} />
      </clipPath>
      <Neon d={contorno} color="#fff" />
      <g clipPath="url(#bx-masa)">
        {(['rojo', 'amarillo', 'verde', 'azul'] as const).map((color, i) => (
          <path key={color} d="M50 50V0H100V50Z" transform={`rotate(${i * 90} 50 50)`} fill={`url(#bx-${color})`} />
        ))}
        <Trazo d="M50 0v100M0 50h100" color="#fff" grosor={1.6} />
      </g>
      <path d={contorno} fill="none" stroke="#fff" strokeWidth={2.4} />
      <Brillo d="M17 29q2-8 10-9M63 13q8-3 11 5" grosor={4} />
    </Dibujo>
  );
}

/** Caras en un lienzo propio, centrado, para ponerlas sobre cualquier órgano. */
function Caras() {
  return (
    <>
      <Dibujo id="bx-cara-bien">
        <Ojo x={34} y={44} r={11} p={6.500} dx={1} dy={1} />
        <Ojo x={66} y={44} r={11} p={6.500} dx={-1} dy={1} />
        <path d="M37 61q13 4 26 0q-2 16-13 16t-13-16Z" fill={TINTA} />
        <path d="M43 73q7-7 14 0q-7 5-14 0Z" fill="#ff7d9c" />
        <path d="M14 60a7 4.500 0 1 0 .1 0ZM86 60a7 4.500 0 1 0 .1 0Z" fill="#ff5d8f" opacity={0.65} />
      </Dibujo>
      <Dibujo id="bx-cara-mal">
        <Ojo x={34} y={47} r={11} p={4} dy={3} />
        <Ojo x={66} y={47} r={11} p={4} dy={3} />
        <Trazo d="M20 36L42 26M80 36L58 26" grosor={6} />
        <Trazo d="M32 75q6-11 12-5t12 0t12 5" grosor={6} />
      </Dibujo>
      <Dibujo id="bx-cara-feliz">
        <Trazo d="M24 48q10-16 20 0M56 48q10-16 20 0" grosor={7} />
        <path d="M32 58h36q-3 22-18 22t-18-22Z" fill={TINTA} />
        <path d="M37 61h26l-2 5h-22Z" fill="#fff" />
      </Dibujo>
    </>
  );
}

export function Organos() {
  return (
    <>
      <Corazon />
      <Estomago />
      <Cerebro />
      <Hueso />
      <Multi />
      <Caras />
    </>
  );
}
