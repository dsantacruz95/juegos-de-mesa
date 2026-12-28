// Medicinas, tratamientos, símbolos de color y reverso.
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA, Trazo } from './pincel';

/** Forma que acompaña siempre al color, para reconocerlo sin verlo. */
export const FORMAS = {
  rojo: 'M50 8L94 86H6Z',
  verde: 'M50 8a42 42 0 1 0 .1 0Z',
  azul: 'M13 13H87V87H13Z',
  amarillo: 'M50 3L90 50L50 97L10 50Z',
  multi: 'M50 3L63 34L97 37L71 59L79 93L50 75L21 93L29 59L3 37L37 34Z',
  gris: 'M27 9H73L97 50L73 91H27L3 50Z',
} as const;

const PILDORA = 'M32 26a18 18 0 0 1 36 0v48a18 18 0 0 1-36 0Z';

/** El Riñón robot no admite medicinas: el gris no tiene. */
export const COLORES_DE_MEDICINA = ['rojo', 'verde', 'azul', 'amarillo', 'multi'] as const;

/** Cápsula: la mitad de abajo lleva el color y su símbolo. */
function Medicinas() {
  return (
    <>
      {COLORES_DE_MEDICINA.map((color) => (
        <Dibujo key={color} id={`bx-medicina-${color}`}>
          <g transform="rotate(38 50 50) translate(-5 -5) scale(1.1)">
            <Neon d={PILDORA} color={NEON[color]} relleno="#f7f4ff" />
            <path d="M32 50h36v24a18 18 0 0 1-36 0Z" fill={color === 'multi' ? 'url(#bx-iris)' : `url(#bx-${color})`} stroke={NEON[color]} strokeWidth={2.4} />
            <path d="M38 47V27q1-9 8-11" fill="none" stroke="#fff" strokeWidth={5} />
            <path d="M62 27v19" fill="none" stroke="#b9b0e8" strokeWidth={3} />
            <g transform="rotate(-38 50 68) translate(37 55) scale(.26)">
              <path d={FORMAS[color]} fill="#fff" stroke={TINTA} strokeWidth={11} />
            </g>
          </g>
          <path d="M13 68q1 9 10 10q-9 1-10 10q-1-9-10-10q9-1 10-10ZM89 56q1 7 8 8q-7 1-8 8q-1-7-8-8q7-1 8-8Z" fill={NEON[color]} />
        </Dibujo>
      ))}
    </>
  );
}

const ROSA = '#ff3bd4';

function Estornudo() {
  return (
    <Dibujo id="bx-contagio">
      <Neon d="M16 68C2 66 2 46 15 44C10 28 29 18 39 27C45 12 70 17 68 33C79 36 79 52 68 55C73 68 56 77 47 69C40 80 21 80 16 68Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Trazo d="M22 38l10 6l-11 5M50 37l-10 7l11 5" grosor={4} />
      <path d="M36 54c9 0 14 6 14 11s-7 8-14 8s-11-4-10-9s4-10 10-10Z" fill={TINTA} />
      <Brillo d="M15 57q-4-6 2-9M45 24q6-6 14-2" />
      {/* La rociada lleva bichitos de los cuatro colores. */}
      <Trazo d="M57 64l13 6M62 56l17-1M51 74l8 12" color={ROSA} grosor={2.6} />
      <Neon d="M85 42a7 7 0 1 0 .1 0Z" color={NEON.verde} relleno="#63c51f" grosor={1.8} />
      <Neon d="M84 66a8 8 0 1 0 .1 0Z" color={NEON.azul} relleno="#1d7fe0" grosor={1.8} />
      <Neon d="M67 82a6 6 0 1 0 .1 0Z" color={NEON.amarillo} relleno="#f5ae0b" grosor={1.8} />
      <Neon d="M82 20a5 5 0 1 0 .1 0Z" color={NEON.rojo} relleno="#e11d48" grosor={1.8} />
      <path d="M82.500 48h.5M87.500 48h.5M81 73h.5M87 73h.5M65 81h.5M69 81h.5M80 19h.5M84 19h.5" stroke={TINTA} strokeWidth={3} />
    </Dibujo>
  );
}

function ManoLarga() {
  return (
    <Dibujo id="bx-ladron">
      {/* Manga, brazo de resorte y mano que agarra. */}
      <Neon d="M31 66C20 53 39 42 46 54S55 66 47 46S51 32 61 42S70 49 64 37" color="#3db8ff" grosor={4.5} />
      <Neon d="M2 76L22 62L40 80L26 98Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Neon d="M20 58L44 82" color="#fff" grosor={5} />
      <g transform="translate(-4 3)">
        <Neon
          d="M59 34C52 27 49 17 54 15C59 13 61 23 65 23C62 14 61 4 67 4C73 3 72 17 74 21C75 11 80 4 85 7C90 10 82 20 83 25C87 19 94 15 97 19C100 24 90 30 89 36C86 45 74 46 68 40Z"
          color={ROSA}
          relleno="url(#bx-rosa)"
        />
        <Brillo d="M67 9q0 6 2 11M84 11l-4 8" grosor={2.6} />
      </g>
      <Trazo d="M8 36l12 4M6 50h10M20 22l8 10" color={ROSA} />
    </Dibujo>
  );
}

function Intercambio() {
  return (
    <Dibujo id="bx-trasplante">
      <g transform="translate(1 27) scale(.46)">
        <Neon d="M50 30C62 8 96 16 92 45C89 68 63 84 50 93C37 84 11 68 8 45C4 16 38 8 50 30Z" color={NEON.rojo} relleno="url(#bx-rojo)" grosor={5} />
      </g>
      <g transform="translate(53 27) scale(.46) rotate(-38 50 50)">
        <Neon d="M28 36H72C76 18 100 26 87 50C100 74 76 82 72 64H28C24 82 0 74 13 50C0 26 24 18 28 36Z" color={NEON.amarillo} relleno="url(#bx-amarillo)" grosor={5} />
      </g>
      <Neon d="M19 26C30 6 62 3 77 19L84 13L83 37L60 34L68 28C57 16 39 16 30 31Z" color={ROSA} relleno="url(#bx-rosa)" />
      <Neon d="M81 74C70 94 38 97 23 81L16 87L17 63L40 66L32 72C43 84 61 84 70 69Z" color={ROSA} relleno="url(#bx-rosa)" />
    </Dibujo>
  );
}

const PALMA = 'M22 96L15 80C8 74 3 62 8 59C12 57 17 66 20 68C17 56 16 45 21 44C26 43 27 55 29 62C29 49 30 39 35 39C41 39 38 52 38 62C41 52 45 46 49 48C53 51 47 62 45 72C45 82 42 88 40 96Z';

function SueltenTodo() {
  return (
    <Dibujo id="bx-guante">
      <Neon d={PALMA} color={ROSA} relleno="url(#bx-rosa)" />
      <g transform="translate(100 0) scale(-1 1)">
        <Neon d={PALMA} color={ROSA} relleno="url(#bx-rosa)" />
      </g>
      {[
        ['translate(10 8) rotate(-24)', NEON.azul],
        ['translate(40 14) rotate(10)', NEON.amarillo],
        ['translate(69 2) rotate(28)', NEON.verde],
      ].map(([sitio, color]) => (
        <g key={color} transform={sitio}>
          <Neon d="M0 2q0-2 2-2h16q2 0 2 2v24q0 2-2 2H2q-2 0-2-2Z" color={color!} relleno="#1b1440" grosor={2} />
          <circle cx={10} cy={14} r={4.500} fill={color} />
        </g>
      ))}
      <Trazo d="M4 30v7M34 45v5M66 43l2 6M96 36v7M42 3v5" color="#fff" grosor={2} />
    </Dibujo>
  );
}

/** Silueta de persona, centrada en x = 0. */
const PERSONA =
  'M0 14a11 11 0 1 0 .1 0ZM-10 37Q0 34 10 37L20 56Q18 62 13 59L10 52V66L14 89Q10 94 5 91L0 74L-5 91Q-10 94-14 89L-10 66V52L-13 59Q-18 62-20 56Z';

/** Dos cuerpos enteros, cada uno con sus órganos, que se cambian de sitio. */
function Cambiazo() {
  const cuerpos = [
    { x: 21, color: ROSA, relleno: 'url(#bx-rosa)', organos: ['rojo', 'verde'] },
    { x: 79, color: NEON.azul, relleno: 'url(#bx-azul)', organos: ['amarillo', 'azul'] },
  ];
  return (
    <Dibujo id="bx-error">
      {cuerpos.map((c) => (
        <g key={c.x} transform={`translate(${c.x} 0)`}>
          <Neon d={PERSONA} color={c.color} relleno={c.relleno} />
          {c.organos.map((organo, i) => (
            <use key={organo} href={`#bx-organo-${organo}`} x={-8} y={37 + i * 17} width={16} height={16} />
          ))}
        </g>
      ))}
      <Neon d="M36 26Q48 10 62 22L66 17L68 34L51 33L56 29Q48 22 41 31Z" color="#fff" relleno="#f7f4ff" grosor={1.6} />
      <Neon d="M64 78Q52 94 38 82L34 87L32 70L49 71L44 75Q52 82 59 73Z" color="#fff" relleno="#f7f4ff" grosor={1.6} />
    </Dibujo>
  );
}

/** Un bicho de perfil bajo la lupa. */
function Reverso() {
  return (
    <Dibujo id="bx-reverso">
      <Neon d="M66 67L86 88" color={ROSA} grosor={9} />
      <Neon d="M44 7a37 37 0 1 0 .1 0Z" color="#22e6ff" relleno="#141036" grosor={4} />
      <Neon d="M31 60l-6 9M43 62l-1 10M55 60l5 9M58 37q1-13 12-15M50 34q-4-11 2-16" color={NEON.verde} />
      <Neon d="M16 56C16 36 30 30 42 31C50 32 53 38 57 39C68 34 75 42 73 50C71 59 63 61 56 59C48 64 24 66 16 56Z" color={NEON.verde} relleno="url(#bx-verde)" />
      <Trazo d="M29 35q-5 13 0 26M42 32q-4 15 0 30" color="#14501a" />
      <Ojo x={64} y={46} r={6} p={3} dx={1.5} />
      <Trazo d="M62 55q4 1 7-2" grosor={2} />
      <Brillo d="M17 32q6-14 21-18" grosor={4.5} />
    </Dibujo>
  );
}

export function Otros() {
  return (
    <>
      {Object.entries(FORMAS).map(([color, d]) => (
        <Dibujo key={color} id={`bx-simbolo-${color}`}>
          <path d={d} />
        </Dibujo>
      ))}
      <Medicinas />
      <Estornudo />
      <ManoLarga />
      <Intercambio />
      <SueltenTodo />
      <Cambiazo />
      <Reverso />
    </>
  );
}
