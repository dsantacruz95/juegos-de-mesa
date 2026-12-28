// Emotes de los personajes de siempre, con la cara muy exagerada para leerse en una burbuja chica.
import { CONTORNOS } from './organos';
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA, Trazo } from './pincel';

/** Corazón macizo de 20 × 18, con la punta abajo. */
const CORAZONCITO = 'M10 4C13-2 22 0 20 7C18 12 13 15 10 18C7 15 2 12 0 7C-2 0 7-2 10 4Z';

function Enamorado() {
  return (
    <Dibujo id="bx-emote-corazon-enamorado">
      <Neon d={CONTORNOS.corazon} color={NEON.rojo} relleno="url(#bx-rojo)" />
      <Brillo d="M13 45q0-13 10-17" grosor={5} />
      {[19, 53].map((x) => (
        <g key={x} transform={`translate(${x} 33) scale(1.4)`}>
          <path d={CORAZONCITO} fill="#ff2f86" stroke="#fff" strokeWidth={2} />
          <circle cx={6} cy={5} r={2.2} fill="#fff" />
        </g>
      ))}
      <path d="M31 64q19 5 38 0q-2 22-19 22t-19-22Z" fill={TINTA} />
      <path d="M40 81q10-9 20 0q-10 8-20 0Z" fill="#ff7d9c" />
      {/* Baba de enamorado. */}
      <path d="M64 69q7 10 3 13t-6-3Z" fill="#8fe9ff" />
      <g fill="#ff5fa8" stroke="#fff" strokeWidth={1.5}>
        <path d={CORAZONCITO} transform="translate(77 1) rotate(14) scale(1.05)" />
        <path d={CORAZONCITO} transform="translate(4 3) rotate(-18) scale(.7)" />
      </g>
    </Dibujo>
  );
}

function Pensando() {
  return (
    <Dibujo id="bx-emote-cerebro-piensa">
      <Neon d={CONTORNOS.cerebro} color={NEON.azul} relleno="url(#bx-azul)" />
      <Trazo d="M50 18q-6 8 1 13M22 22q-3 10 8 10M78 22q3 10-8 10M10 45q8-3 10 4M90 45q-8-3-10 4" color="#0b2a78" grosor={3.4} />
      <Brillo d="M16 34q3-6 10-7" />
      <Trazo d="M21 37l21 2M58 31q9-10 20-3" grosor={5} />
      <Ojo x={34} y={50} r={10} p={5} dx={3.5} dy={-3.5} />
      <Ojo x={66} y={47} r={11.500} p={5.500} dx={4} dy={-4} />
      <Trazo d="M46 67q8-5 17 1" grosor={4.5} />
      {/* La mano en la barbilla. */}
      <Neon d="M22 99C18 89 24 80 33 78L51 74C57 73 58 80 52 82L45 84C53 84 53 91 46 92C47 97 40 100 34 99Z" color="#d7e9ff" relleno="#8ecbff" grosor={2} />
      <Trazo d="M37 85h9M36 92h8" color="#0b2a78" grosor={2} />
      <g fill="#fff">
        <circle cx={82} cy={17} r={3} />
        <circle cx={90} cy={9} r={4.500} />
      </g>
      <Trazo d="M7 6q1-7 8-6t5 7q-2 4-6 6v4" color="#ffd93b" grosor={4.5} />
      <circle cx={14} cy={25} r={3} fill="#ffd93b" />
    </Dibujo>
  );
}

function Burlon() {
  return (
    <Dibujo id="bx-emote-bicho-burla">
      <Neon
        d="M50 8C72 8 84 28 85 52C86 70 97 72 96 82C95 90 86 89 82 86C78 84 76 94 68 93C61 92 60 87 50 88C40 89 39 94 32 93C24 92 22 84 18 86C10 89 4 88 4 82C4 72 14 70 15 52C16 28 28 8 50 8Z"
        color={NEON.verde}
        relleno="url(#bx-verde)"
      />
      <Brillo d="M25 42q2-16 14-23" />
      <Trazo d="M26 33l16 9l-17 8" grosor={5} />
      <Ojo x={65} y={40} r={13} p={6} dx={-3} dy={2} />
      <path d="M27 58q23 9 47-2q-1 24-23 24t-24-22Z" fill={TINTA} />
      <path d="M33 61l6 8l5-6ZM68 59l-6 9l-5-6Z" fill="#fff" />
      {/* Lenguota fuera. */}
      <Neon d="M42 71C41 82 42 99 55 99C69 99 67 82 63 70Q52 75 42 71Z" color="#ff9bd6" relleno="#ff3b9d" grosor={2} />
      <Trazo d="M53 74v16" color="#a80f62" grosor={2.6} />
      {/* La mano junto a la sien, moviendo los dedos. */}
      <Trazo d="M87 16l8-9M91 27l8-3M80 10l2-9" color={NEON.verde} grosor={4} />
    </Dibujo>
  );
}

function Asco() {
  return (
    <Dibujo id="bx-emote-estomago-asco">
      {/* La misma silueta de la carta: solo cambia la cara. */}
      <Neon d="M46 34L42 7q9-5 17 1l1 24Z" color={NEON.verde} relleno="#2f8a1c" />
      <Neon d="M28 72C17 70 6 78 6 90q8 5 15 0c0-6 5-7 12-6Z" color={NEON.verde} relleno="#2f8a1c" />
      <Neon d={CONTORNOS.estomago} color={NEON.verde} relleno="url(#bx-verde)" />
      {/* Se pone verde oscuro de puro asco. */}
      <path d="M45 26C52 31 61 30 70 29C85 27 93 37 93 48Q68 37 42 45C43 39 42 32 45 26Z" fill="#14501a" opacity={0.6} />
      <Brillo d="M82 38q8 6 8 15" grosor={4} />
      <Trazo d="M42 42l17 7M86 41l-16 8" grosor={4.5} />
      <Trazo d="M43 52l12 5l-12 5M84 51l-12 5l12 5" grosor={4} />
      <path d="M36 77q5-9 11-4t10 0t10 0t11 3q-5 13-21 13t-21-12Z" fill={TINTA} />
      <Neon d="M55 81C54 90 56 98 65 97C73 96 72 87 70 80Z" color="#ff9bd6" relleno="#e0559e" grosor={1.8} />
      <Neon d="M95 62c3 5 5 8 5 11a5 5 0 0 1-10 0c0-3 2-6 5-11Z" color="#d7fbff" relleno="#8fe9ff" grosor={1.4} />
      {/* Tufos. */}
      <Trazo d="M20 14q7 5 0 11t0 11M9 33q6 5 0 10t0 9M78 2q-7 5 0 10t0 9" color="#e4ffa0" grosor={3.2} />
    </Dibujo>
  );
}

function Dormido() {
  return (
    <Dibujo id="bx-emote-hueso-dormido">
      <g transform="translate(-6 -5) scale(1.12)">
        <Neon d={CONTORNOS.hueso} color={NEON.amarillo} relleno="url(#bx-amarillo)" />
      </g>
      <Brillo d="M9 33q3-6 9-5M33 38h26" grosor={4} />
      <Trazo d="M24 49q9 9 18 0M58 49q9 9 18 0" grosor={4.5} />
      <path d="M42 66a8 9 0 1 0 16 0a8 9 0 1 0-16 0Z" fill={TINTA} />
      <path d="M17 62a6 4 0 1 0 12 0a6 4 0 1 0-12 0ZM71 62a6 4 0 1 0 12 0a6 4 0 1 0-12 0Z" fill="#ff5d8f" opacity={0.6} />
      {/* El globito de la nariz. */}
      <circle cx={68} cy={72} r={12} fill="#8fe9ff" opacity={0.6} stroke="#fff" strokeWidth={2} />
      <Brillo d="M62 69q2-5 7-5" grosor={2.6} />
      <Trazo d="M71 9h15l-15 16h15M52 6h9l-9 10h9M90 0h7l-7 8h7" color="#fff" grosor={3.8} />
    </Dibujo>
  );
}

function Furioso() {
  return (
    <Dibujo id="bx-emote-bicho-furioso">
      <Neon
        d="M50 12L60 24L74 14L76 30L93 28L85 43L99 54L85 62L92 78L75 78L72 94L59 85L50 98L41 85L28 94L25 78L8 78L15 62L1 54L15 43L7 28L24 30L26 14L40 24Z"
        color={NEON.rojo}
        relleno="url(#bx-rojo)"
      />
      <Ojo x={34} y={51} r={11} p={3.5} dx={3} dy={2} />
      <Ojo x={66} y={51} r={11} p={3.5} dx={-3} dy={2} />
      <path d="M17 29q18 3 33 17q15-14 33-17l1 10q-17 4-34 18Q33 43 16 39Z" fill={TINTA} />
      {/* Dientes apretados. */}
      <path d="M27 68q23-8 46 0l-4 18q-19-6-38 0Z" fill="#fff" stroke={TINTA} strokeWidth={3} />
      <Trazo d="M28 76q22-5 44 0M39 66v17M50 64v17M61 66v17" grosor={2} />
      {/* Humo por las orejas y la vena hinchada. */}
      <g fill="#f4f2ff">
        <path d="M2 18a6 6 0 0 1 5-9a7 7 0 0 1 12 1a6 6 0 0 1-3 11q-8 3-14-3ZM98 18a6 6 0 0 0-5-9a7 7 0 0 0-12 1a6 6 0 0 0 3 11q8 3 14-3Z" />
      </g>
      <Trazo d="M44 4q5 5 0 10M57 4q-5 5 0 10" color="#fff" grosor={3.6} />
    </Dibujo>
  );
}

export function Emotes() {
  return (
    <>
      <Enamorado />
      <Pensando />
      <Burlon />
      <Asco />
      <Dormido />
      <Furioso />
    </>
  );
}
