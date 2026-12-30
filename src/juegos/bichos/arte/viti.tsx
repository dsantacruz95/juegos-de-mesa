// Viti, la mascota de la web: su carta, dormido y sus caras para los emotes.
import type { ReactNode } from 'react';
import { BRILLO, CABEZA, CACHETES, FLEQUILLO, NARIZ, OREJAS, PELO, RISA, RULO, SONRISA, dientes, encia } from '../../../ui/viti/trazos';
import { Dibujo, Neon, Ojo, TINTA, Trazo } from './pincel';

const LAGRIMA = '#7fd8ff';

/** Cabeza pelona con su rulo. */
function Cabeza({ rulo = true }: { rulo?: boolean }) {
  return (
    <>
      <Neon d={CABEZA} color="#ffc46b" relleno="url(#bx-piel)" />
      <Trazo d={OREJAS} color="#b8683c" grosor={2} />
      {rulo && (
        <>
          <path d={FLEQUILLO} fill={PELO} />
          <Trazo d={RULO} color={PELO} grosor={3.6} />
        </>
      )}
      <path d={BRILLO} fill="none" stroke="#fff" strokeWidth={4.500} opacity={0.55} />
    </>
  );
}

function Cachetes() {
  return <path d={CACHETES} fill="#ff6f8f" opacity={0.5} />;
}

function Nariz() {
  return <Trazo d={NARIZ} color="#a85a34" grosor={2.4} />;
}

/** Boca abierta con la encía de abajo y sus dos dientitos, que recién salen. `y` es la altura de los dientes. */
function Boca({ id, d, y }: { id: string; d: string; y: number }) {
  return (
    <>
      <clipPath id={id}>
        <path d={d} />
      </clipPath>
      <path d={d} fill="#6b0f2c" />
      <g clipPath={`url(#${id})`}>
        <path d={encia(y)} fill="#ff8fa6" />
        <path d={dientes(y)} fill="#fff" stroke="#cdbfe0" strokeWidth={0.9} />
      </g>
      <path d={d} fill="none" stroke={TINTA} strokeWidth={2.6} />
    </>
  );
}

const CEJAS = 'M28 35q6-4 12-1M60 34q6-3 12 1';

/** Corazón y destellos de la carta. */
function Adorno() {
  return (
    <>
      <path d="M10 14q1.300 7 8 8q-6.700 1.300-8 8q-1.300-6.700-8-8q6.700-1 8-8ZM92 78q1 6 7 7q-6 1-7 7q-1-6-7-7q6-1 7-7Z" fill="#fff0c2" />
      <Neon d="M88 12C90.500 7.500 98 9 97 15.500C96 20.500 90.500 24 88 26C85.500 24 80 20.500 79 15.500C78 9 85.500 7.500 88 12Z" color="#ff5fa8" relleno="#ff3b8d" grosor={1.6} />
    </>
  );
}

function Cara({ id, children }: { id: string; children: ReactNode }) {
  return (
    <Dibujo id={id}>
      <Cabeza />
      {children}
    </Dibujo>
  );
}

export function Viti() {
  return (
    <>
      <Cara id="bx-viti">
        <Trazo d={CEJAS} color={PELO} grosor={2.6} />
        <Ojo x={35} y={47} r={8.500} p={6} dx={0.6} dy={0.4} />
        <Ojo x={65} y={47} r={8.500} p={6} dx={-0.6} dy={0.4} />
        <Cachetes />
        <Nariz />
        <Boca id="bx-boca-viti" d={SONRISA} y={74} />
        <Adorno />
      </Cara>

      <Dibujo id="bx-viti-dormido">
        <Cabeza rulo={false} />
        <Trazo d="M28 45q7 7 14 0M58 45q7 7 14 0" grosor={3.4} />
        <Trazo d="M29 49l-3 3M35 52v4M71 49l3 3M65 52v4" grosor={1.8} />
        <Cachetes />
        <Nariz />
        <Boca id="bx-boca-duerme" d="M38 66Q50 63 62 66Q64 81 50 81Q36 81 38 66Z" y={72.5} />
        {/* Gorrito de dormir, caído hacia un lado, con su borla. */}
        <Neon d="M18 32C19 14 34 2 52 2C69 3 82 15 83 32Q50 17 18 32Z" color="#3db8ff" relleno="url(#bx-azul)" />
        <Neon d="M52 2C28-8 4 3 2 34L11 36C13 21 23 13 36 13Z" color="#3db8ff" relleno="url(#bx-azul)" grosor={2} />
        <Neon d="M15 35Q50 17 85 35L86 27Q50 7 14 27Z" color="#d7e9ff" relleno="#f4f2ff" grosor={1.6} />
        <Neon d="M6.500 32a8 8 0 1 0 .1 0Z" color="#d7e9ff" relleno="#f4f2ff" grosor={1.6} />
        <path d="M61 10q.6 3.500 4 4q-3.400.6-4 4q-.6-3.400-4-4q3.400-.5 4-4ZM40 7q.4 2.500 3 3q-2.600.4-3 3q-.4-2.600-3-3q2.600-.5 3-3Z" fill="#ffd93b" />
      </Dibujo>

      <Dibujo id="bx-viti-duerme">
        <use href="#bx-viti-dormido" width="100" height="100" />
        <Trazo d="M84 16h11l-11 12h11M76 3h7l-7 8h7" color="#bfe6ff" grosor={3.4} />
      </Dibujo>

      <Cara id="bx-viti-bosteza">
        <Trazo d="M26 36q8-8 16-5M58 31q8-3 16 5" color={PELO} grosor={2.8} />
        <Trazo d="M27 48q8 5 16-1M57 47q8 6 16 1" grosor={3.6} />
        <Cachetes />
        <Trazo d="M47 55q3 2.600 6 0" color="#a85a34" grosor={2.4} />
        <Boca id="bx-boca-bosteza" d="M50 59C64 59 67 70 65 79C63 89 57 93 50 93C43 93 37 89 35 79C33 70 36 59 50 59Z" y={81} />
        <path d="M76 49c3 4 5 7 5 9a5 5 0 0 1-10 0c0-2 2-5 5-9Z" fill={LAGRIMA} stroke={TINTA} strokeWidth={1.4} />
      </Cara>

      <Cara id="bx-emote-viti-rie">
        <Trazo d="M26 49q9-12 18 0M56 49q9-12 18 0" grosor={4.4} />
        <Cachetes />
        <Nariz />
        <Boca id="bx-boca-rie" d={RISA} y={78} />
        <path d="M22 50Q7 52 8 63a6 6 0 0 0 11 0ZM78 50Q93 52 92 63a6 6 0 0 1-11 0Z" fill={LAGRIMA} stroke={TINTA} strokeWidth={1.6} />
      </Cara>

      <Cara id="bx-emote-viti-llora">
        <Trazo d="M26 39q7-7 15-4M59 35q8-3 15 4" color={PELO} grosor={3.2} />
        <Trazo d="M27 46l14 5l-14 4M73 46l-14 5l14 4" grosor={3.8} />
        <path d="M28 57q-8 17-6 33h14q-4-17 1-31ZM72 57q8 17 6 33H64q4-17-1-31Z" fill={LAGRIMA} stroke="#2b9fd6" strokeWidth={1.4} />
        <Nariz />
        <Boca id="bx-boca-llora" d="M36 83Q31 63 50 63Q69 63 64 83Q50 75 36 83Z" y={73} />
      </Cara>

      <Cara id="bx-emote-viti-asombro">
        <Trazo d="M24 29q8-8 17-3M59 26q9-5 17 3" color={PELO} grosor={3.2} />
        <Ojo x={34} y={46} r={12} p={4} />
        <Ojo x={66} y={46} r={12} p={4} />
        <Cachetes />
        <Nariz />
        <Boca id="bx-boca-asombro" d="M50 62C62 62 64 71 63 77C62 87 56 90 50 90C44 90 38 87 37 77C36 71 38 62 50 62Z" y={78} />
      </Cara>

      <Cara id="bx-emote-viti-guino">
        <Trazo d="M26 33q7-6 15-2M59 39q7-3 14 1" color={PELO} grosor={3.2} />
        <Ojo x={35} y={46} r={10.500} p={7} dx={1} />
        <Trazo d="M57 49q9-10 18-1" grosor={4.4} />
        <Cachetes />
        <Nariz />
        <Boca id="bx-boca-guino" d="M32 66Q52 68 72 59Q72 85 52 86Q35 86 32 66Z" y={74} />
        <path d="M89 28q1.500 9 10 10q-8.500 1.500-10 10q-1.500-8.500-10-10q8.500-1 10-10Z" fill="#fff0c2" />
      </Cara>
    </>
  );
}
