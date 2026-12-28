// Bichos mutantes: el mismo personaje de cada color, crecido y malote. Los cuernos y los rayos los delatan sin color.
import { erizo } from './bichos';
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA } from './pincel';

const CUERNO = '#ffe9c2';

/** Chispazos de la mutación. */
function Rayos({ d }: { d: string }) {
  return <path d={d} fill="#fff36b" stroke={TINTA} strokeWidth={1.2} />;
}

function Rojo() {
  return (
    <Dibujo id="bx-bicho-rojo-fuerte">
      <g transform="translate(3 5) scale(.94)">
        <Neon d="M29 34C10 32 0 18 4 1C10 14 23 17 41 23ZM71 34C90 32 100 18 96 1C90 14 77 17 59 23Z" color={CUERNO} relleno="#c98f4a" />
        <Neon d={erizo(50, 59, 29, 45, 13)} color={NEON.rojo} relleno="url(#bx-rojo)" />
        <Brillo d="M28 53q3-12 13-17" />
        <Ojo x={50} y={37} r={8} p={3.4} dy={1.5} />
        <Ojo x={35} y={54} r={9.500} p={3.6} dx={2.5} dy={1} />
        <Ojo x={65} y={54} r={9.500} p={3.6} dx={-2.5} dy={1} />
        <path d="M21 39q15 3 29 14q14-11 29-14l1 7q-14 4-30 16q-16-12-30-16Z" fill={TINTA} />
        <path d="M28 70q22 9 44 0q-3 23-22 23t-22-23Z" fill={TINTA} />
        <path d="M32 72l5 12l5-9ZM68 72l-5 12l-5-9ZM44 76l3 5l3-5l3 5l3-5ZM40 90l4-8l4 9ZM60 90l-4-8l-4 9Z" fill="#fff" />
        <Rayos d="M4 34l10 11l-6 1l7 13L2 46l7-2ZM96 34L86 45l6 1l-7 13l13-13l-7-2Z" />
      </g>
    </Dibujo>
  );
}

function Verde() {
  return (
    <Dibujo id="bx-bicho-verde-fuerte">
      <g transform="translate(3 5) scale(.94)">
        <Neon d="M36 24C24 20 20 10 23 0C29 10 38 10 46 15ZM64 24C76 20 80 10 77 0C71 10 62 10 54 15Z" color={CUERNO} relleno="#c98f4a" />
        {/* Ahora tiene brazos, con garras. */}
        <Neon
          d="M50 12C68 12 76 26 75 43C80 46 84 40 83 30L80 20L87 26L89 16L93 26L99 22L94 34C97 54 86 62 76 61C77 74 93 78 95 87C96 95 86 95 80 90C77 98 66 99 62 92C56 90 53 96 46 94C40 92 36 99 28 96C22 94 22 89 17 91C9 96 2 92 6 85C11 77 23 74 24 61C14 62 3 54 6 34L1 22L7 26L11 16L13 26L20 20L17 30C16 40 20 46 25 43C24 26 32 12 50 12Z"
          color={NEON.verde}
          relleno="url(#bx-verde)"
        />
        <Brillo d="M30 42q1-15 12-23" />
        <Ojo x={50} y={27} r={8} p={3} dy={2} />
        <Ojo x={38} y={45} r={9.500} p={3.4} dx={2} dy={2} />
        <Ojo x={62} y={45} r={9.500} p={3.4} dx={-2} dy={2} />
        <path d="M25 32q14 2 25 13q11-11 25-13v7q-12 3-25 13q-13-10-25-13Z" fill={TINTA} />
        <path d="M29 61q21 8 42 0q-2 26-21 26t-21-26Z" fill={TINTA} />
        <path d="M32 63l5 11l5-8ZM68 63l-5 11l-5-8ZM45 66l5 9l5-9Z" fill="#fff" />
        <Neon d="M55 77c2 8 8 10 8 17a5 5 0 0 1-10 0c0-6 3-9 2-17Z" color="#d7fbff" relleno="#8fe9ff" grosor={1.4} />
        <circle cx={73} cy={80} r={3.5} fill="#e4ffa0" opacity={0.8} />
        <circle cx={24} cy={83} r={2.5} fill="#e4ffa0" opacity={0.8} />
        <Rayos d="M91 46l8 8l-5 1l5 11l-12-11l6-2ZM9 46l-8 8l5 1l-5 11l12-11l-6-2Z" />
      </g>
    </Dibujo>
  );
}

function Azul() {
  return (
    <Dibujo id="bx-bicho-azul-fuerte">
      <g transform="translate(3 5) scale(.94)">
        {/* Las antenas se volvieron tenazas. */}
        <Neon d="M34 36Q22 32 20 24M66 36Q78 32 80 24" color={NEON.azul} grosor={5} />
        <Neon
          d="M22 30C8 30-1 18 4 5C6 2 9 1 12 2L11 15L19 10L23 1C32 4 36 14 32 22C30 27 27 30 22 30ZM78 30C92 30 101 18 96 5C94 2 91 1 88 2L89 15L81 10L77 1C68 4 64 14 68 22C70 27 73 30 78 30Z"
          color={NEON.azul}
          relleno="url(#bx-azul)"
        />
        <Neon d="M26 50L9 44L2 53M24 65L6 66L2 78M32 79L17 87L19 98M74 50L91 44L98 53M76 65L94 66L98 78M68 79L83 87L81 98" color={NEON.azul} grosor={3.6} />
        <Neon d="M50 28L57 19L61 30C74 34 82 45 82 61C82 82 69 94 50 94C31 94 18 82 18 61C18 45 26 34 39 30L43 19Z" color={NEON.azul} relleno="url(#bx-azul)" />
        <Brillo d="M25 53q2-9 9-15" />
        <Ojo x={37} y={57} r={11.500} p={3.4} dx={3} dy={1} />
        <Ojo x={64} y={56} r={12.500} p={3.4} dx={-3} dy={1} />
        <Ojo x={44} y={39} r={5} p={2.2} dy={1} />
        <Ojo x={59} y={39} r={5} p={2.2} dy={1} />
        <path d="M22 41q17 2 28 12q11-11 28-13v6q-14 3-28 14q-13-10-28-13Z" fill={TINTA} />
        <path d="M31 76q5-9 10-3t9-1t9 1t10 3q-5 14-19 14t-19-14Z" fill={TINTA} />
        <path d="M35 76l4 9l4-8ZM65 76l-4 9l-4-8ZM46 74l4 7l4-7Z" fill="#fff" />
        <Rayos d="M47 0l-7 10h6l-4 10l14-13h-6l4-7Z" />
      </g>
    </Dibujo>
  );
}

function Amarillo() {
  return (
    <Dibujo id="bx-bicho-amarillo-fuerte">
      <g transform="translate(3 5) scale(.94)">
        <Neon d="M19 68L4 76L3 90M28 80L18 96M81 68L96 76L97 90M72 80L82 96" color={NEON.amarillo} grosor={4.5} />
        {/* Púas en el caparazón y un cuernazo de rinoceronte. */}
        <Neon
          d="M7 66C7 56 10 48 14 42L1 30L22 30C25 27 27 25 30 24L29 12L43 20Q50 18 57 20L71 12L70 24C73 25 75 27 78 30L99 30L86 42C90 48 93 56 93 66C93 76 75 80 50 80S7 76 7 66Z"
          color={NEON.amarillo}
          relleno="url(#bx-amarillo)"
        />
        <path d="M24 30q-10 9-14 23q9 3 16 12q0-16 10-36q-7 0-12 1ZM76 30q10 9 14 23q-9 3-16 12q0-16-10-36q7 0 12 1Z" fill={TINTA} opacity={0.85} />
        <Neon d="M26 68C26 51 37 43 50 43S74 51 74 68C74 84 64 93 50 93S26 84 26 68Z" color={NEON.amarillo} relleno="#ffe27a" />
        <Neon d="M41 50C33 34 36 14 58 1C52 12 55 18 62 18C55 24 54 36 59 50Q50 45 41 50Z" color={CUERNO} relleno="#c98f4a" />
        <Brillo d="M43 36q-2-15 8-25" grosor={2.4} />
        <Ojo x={37} y={64} r={8.500} p={3.4} dx={2.5} dy={1.5} />
        <Ojo x={63} y={64} r={8.500} p={3.4} dx={-2.5} dy={1.5} />
        <path d="M24 49q14 3 24 13l-2 5q-10-7-22-10ZM76 49q-14 3-24 13l2 5q10-7 22-10Z" fill={TINTA} />
        <path d="M38 77q12-7 24 0q-4 12-12 12t-12-12Z" fill={TINTA} />
        <path d="M42 76l3 7l3-7ZM52 76l3 7l3-7Z" fill="#fff" />
        {/* Mandíbulas. */}
        <Neon d="M31 80C20 86 24 99 38 99C31 94 32 89 38 85ZM69 80C80 86 76 99 62 99C69 94 68 89 62 85Z" color={CUERNO} relleno="#7a3b00" grosor={1.8} />
        <Rayos d="M10 2l9 11l-6 1l6 12L6 14l7-2ZM90 2l-9 11l6 1l-6 12l13-12l-7-2Z" />
      </g>
    </Dibujo>
  );
}

function Multi() {
  return (
    <Dibujo id="bx-bicho-multi-fuerte">
      <g transform="translate(3 5) scale(.94)">
        {/* Le salieron alas de murciélago y la cola ahora pincha. */}
        <Neon d="M29 47C24 25 12 17 1 15C6 25 5 31 1 37C9 36 13 40 13 47C18 44 22 46 24 54Z" color={NEON.rojo} relleno="url(#bx-rojo)" />
        <Neon d="M71 47C76 25 88 17 99 15C94 25 95 31 99 37C91 36 87 40 87 47C82 44 78 46 76 54Z" color={NEON.azul} relleno="url(#bx-azul)" />
        <Neon d="M70 79C82 92 98 84 93 68" color={NEON.verde} grosor={4.5} />
        <Neon d="M92 57L100 71L93 69L86 74Z" color={NEON.verde} relleno="url(#bx-verde)" grosor={1.8} />
        <Neon d="M36 31C22 26 17 13 21 1C28 12 37 13 46 22ZM64 31C78 26 83 13 79 1C72 12 63 13 54 22ZM46 26L50 7L54 26Z" color={NEON.amarillo} relleno="url(#bx-amarillo)" />
        <Neon d="M36 87q-4 9-15 10q2-8 9-13ZM64 87q4 9 15 10q-2-8-9-13Z" color={NEON.verde} relleno="#1d6b25" />
        <Neon
          d="M50 23C68 23 80 36 80 57C80 78 67 91 50 91C42 91 35 89 30 85L17 89L22 76L12 70L21 61L13 49L25 43L22 30L36 32L41 23Z"
          color="#fff"
          relleno="url(#bx-iris)"
          grosor={2}
        />
        <Brillo d="M60 29q11 3 15 14" />
        <Ojo x={36} y={52} r={9} p={3.4} dx={2.5} dy={1.5} />
        <Ojo x={64} y={50} r={13} p={4.5} dx={-3} dy={1} />
        <Ojo x={48} y={34} r={6.500} p={2.6} dy={1.5} />
        <path d="M23 37q16 3 28 14q11-14 28-16v7q-15 4-28 17q-12-11-28-15Z" fill={TINTA} />
        <path d="M29 68q21 9 43-2q-2 23-21 23t-22-21Z" fill={TINTA} />
        <path d="M33 70l5 11l5-8ZM68 68l-5 12l-5-8ZM46 73l4 8l4-8Z" fill="#fff" />
        <Rayos d="M12 58l-9 10l6 1l-6 12l13-13l-7-2Z" />
      </g>
    </Dibujo>
  );
}

export function Mutantes() {
  return (
    <>
      <Rojo />
      <Verde />
      <Azul />
      <Amarillo />
      <Multi />
    </>
  );
}
