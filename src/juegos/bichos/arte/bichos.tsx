// Cada bicho se reconoce por su silueta, aun sin color.
import { Brillo, Dibujo, NEON, Neon, Ojo, TINTA, Trazo } from './pincel';

/** Contorno erizado: púas curvas alrededor de un cuerpo redondo. */
export function erizo(cx: number, cy: number, dentro: number, fuera: number, puas: number) {
  const punto = (r: number, i: number) => {
    const a = (i / puas) * 2 * Math.PI - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  };
  let d = `M${punto(dentro, 0)}`;
  for (let i = 0; i < puas; i++) {
    d += `Q${punto(dentro * 1.06, i + 0.36)} ${punto(fuera, i + 0.5)}`;
    d += `Q${punto(dentro * 1.06, i + 0.64)} ${punto(dentro, i + 1)}`;
  }
  return `${d}Z`;
}

function Rojo() {
  return (
    <Dibujo id="bx-bicho-rojo">
      <Neon d={erizo(50, 53, 31, 47, 11)} color={NEON.rojo} relleno="url(#bx-rojo)" />
      <Brillo d="M29 45q3-11 13-15" />
      <Ojo x={38} y={50} r={9} p={4.6} dx={1.8} dy={1} />
      <Ojo x={62} y={50} r={9} p={4.6} dx={-1.8} dy={1} />
      {/* Cejas que tapan medio ojo: el ceño del gruñón. */}
      <path d="M24 32q14 3 25 14l-2 4q-12-6-24-10ZM76 32q-14 3-25 14l2 4q12-6 24-10Z" fill={TINTA} />
      <path d="M35 73q15-13 30 0q-15-4-30 0Z" fill={TINTA} stroke={TINTA} strokeWidth={3} />
      <path d="M40 68.500l3.500 7l3.500-8.500ZM53 67l3.500 8.500l3.500-7Z" fill="#fff" />
    </Dibujo>
  );
}

function Verde() {
  return (
    <Dibujo id="bx-bicho-verde">
      <Neon
        d="M43 24C38 14 46 4 58 8C68 11 69 20 64 24C62 19 56 18 55 24C72 30 78 46 79 62C80 72 93 74 93 82C93 88 85 89 80 86C76 84 73 94 65 93C58 92 58 87 50 88C42 89 40 94 32 93C24 92 25 85 19 86C11 87 6 85 7 80C8 74 20 73 21 62C22 44 30 28 43 24Z"
        color={NEON.verde}
        relleno="url(#bx-verde)"
      />
      <Brillo d="M29 58q1-17 14-26" />
      <circle cx={71} cy={74} r={3.5} fill="#e4ffa0" opacity={0.7} />
      <circle cx={28} cy={79} r={2.2} fill="#e4ffa0" opacity={0.7} />
      <Ojo x={38} y={50} r={10} p={4} dy={4} />
      <Ojo x={63} y={50} r={10} p={4} dy={4} />
      {/* Párpados caídos sobre los ojos. */}
      <path d="M26.500 52C25 33 51 33 49.500 52Q38 48 26.500 52ZM51.500 52C50 33 76 33 74.500 52Q63 48 51.500 52Z" fill="#4da51c" stroke={TINTA} strokeWidth={2.2} />
      <path d="M40 68q11-5 21 0q-1 12-11 12t-10-12Z" fill={TINTA} />
      <path d="M45 77q5-6 10 0q-5 3-10 0Z" fill="#ff7d9c" />
      <Neon d="M59 70c2 6 6 8 6 13a4.500 4.500 0 0 1-9 0c0-5 3-7 3-13Z" color="#d7fbff" relleno="#8fe9ff" grosor={1.4} />
      <Trazo d="M74 20h9l-9 10h9M87 7h7l-7 8h7" color={NEON.verde} grosor={2.8} />
    </Dibujo>
  );
}

function Azul() {
  return (
    <Dibujo id="bx-bicho-azul">
      <Neon d="M40 27Q39 12 30 9M60 27Q61 12 70 9" color={NEON.azul} />
      <Neon d="M24 9a6 6 0 1 0 12 0a6 6 0 1 0-12 0ZM64 9a6 6 0 1 0 12 0a6 6 0 1 0-12 0Z" color={NEON.azul} relleno="url(#bx-azul)" />
      <Neon d="M24 45L11 39L5 46M23 59L9 60L5 70M30 74L17 80L18 91M76 45L89 39L95 46M77 59L91 60L95 70M70 74L83 80L82 91" color={NEON.azul} grosor={2.8} />
      <Neon d="M50 24C68 24 78 34 78 55C78 76 67 87 50 87C33 87 22 76 22 55C22 34 32 24 50 24Z" color={NEON.azul} relleno="url(#bx-azul)" />
      <Brillo d="M29 40q4-9 13-11" />
      <Ojo x={37} y={49} r={13.500} p={4.2} dx={3} dy={1} />
      <Ojo x={64} y={47} r={14.500} p={4.2} dx={-4} dy={2} />
      <path d="M35 73q4-8 8-3t7 0t7 0t8 3q-4 8-15 8t-15-8Z" fill={TINTA} />
      <path d="M40 73.500h20l-1.500 3.500h-17Z" fill="#fff" />
      <Neon d="M85 24c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10Z" color="#d7fbff" relleno="#8fe9ff" grosor={1.3} />
      <Trazo d="M7 26l5 5M4 34l6 2M93 55l4-3M93 82l4 3" color={NEON.azul} grosor={2.2} />
    </Dibujo>
  );
}

function Amarillo() {
  return (
    <Dibujo id="bx-bicho-amarillo">
      <Neon d="M22 68L9 78M31 77L24 92M78 68L91 78M69 77L76 92" color={NEON.amarillo} grosor={3.4} />
      {/* Caparazón en cúpula, con rayas. */}
      <Neon d="M7 66C7 32 26 14 50 14S93 32 93 66C93 76 75 80 50 80S7 76 7 66Z" color={NEON.amarillo} relleno="url(#bx-amarillo)" />
      <path d="M45 15q5-1 10 0v32h-10ZM24 25q-10 9-14 23q9 3 16 12q0-21 10-41q-7 2-12 6ZM76 25q10 9 14 23q-9 3-16 12q0-21-10-41q7 2 12 6Z" fill={TINTA} opacity={0.85} />
      <Brillo d="M16 43q4-11 13-18M57 21q7 1 11 5" />
      <Neon d="M26 67C26 50 37 42 50 42S74 50 74 67C74 82 64 91 50 91S26 82 26 67Z" color={NEON.amarillo} relleno="#ffe27a" />
      {/* Copete de presumido. */}
      <Neon d="M37 46C33 30 46 17 62 21C72 23 78 32 72 37C71 31 65 30 62 32C68 35 67 43 61 45Q49 40 37 46Z" color={NEON.amarillo} relleno="#7a3b00" grosor={2} />
      <Brillo d="M42 34q5-8 16-9" grosor={2.4} />
      <Ojo x={39} y={62} r={8} p={4} dx={2.5} dy={1.5} />
      <Ojo x={61} y={62} r={8} p={4} dx={2.5} dy={1.5} />
      <path d="M30 61.500C30 49 48 49 48 61.500ZM52 61.500C52 49 70 49 70 61.500Z" fill="#f5ae0b" stroke={TINTA} strokeWidth={2} />
      <Trazo d="M30 52q8-3 17 1M53 49q9-7 18-1" grosor={3.2} />
      <Trazo d="M39 76q14 9 24-4" grosor={3.2} />
      <path d="M48 80l8-1.500l-2 5q-3 1-6-3.500Z" fill="#fff" />
      <path d="M84 16q1 7 8 8q-7 1-8 8q-1-7-8-8q7-1 8-8Z" fill="#fff" />
    </Dibujo>
  );
}

function Multi() {
  return (
    <Dibujo id="bx-bicho-multi">
      {/* Cola enroscada, cuerno liso de un lado y antena del otro. */}
      <Neon d="M70 74C86 82 98 70 93 59C89 50 77 54 79 62C80 67 87 67 87 62" color={NEON.azul} grosor={4} />
      <Neon d="M36 28C28 24 24 16 27 6C36 9 43 16 46 25Z" color={NEON.rojo} relleno="url(#bx-rojo)" />
      <Neon d="M62 27Q65 14 77 13" color={NEON.verde} />
      <Neon d="M73 13a5.500 5.500 0 1 0 11 0a5.500 5.500 0 1 0-11 0Z" color={NEON.verde} relleno="url(#bx-verde)" />
      <Neon d="M34 82q-4 9-13 9q1-8 8-13ZM64 83q2 8 11 9q0-8-6-13Z" color={NEON.verde} relleno="#1d6b25" />
      {/* Media cabeza erizada y media lisa. */}
      <Neon
        d="M50 23C68 23 82 35 82 55C82 75 68 87 50 87C41 87 34 85 29 80L15 83L21 71L8 66L19 57L9 46L23 42L19 28L34 32L39 23Z"
        color="#fff"
        relleno="url(#bx-iris)"
        grosor={2}
      />
      <path d="M50 24q-6 16 0 31t0 31" fill="none" stroke="#fff" strokeWidth={1.5} strokeDasharray="3 4" />
      <Brillo d="M59 29q12 3 16 14" />
      <Ojo x={34} y={47} r={8.500} p={3.6} dx={2.5} dy={2} />
      <Ojo x={65} y={45} r={14} p={6} dx={-2} dy={-3} />
      <Trazo d="M24 36q9-3 18 3" />
      <path d="M32 65q18 8 37-1q-2 17-18 17t-19-16Z" fill={TINTA} />
      <Neon d="M47 73C47 82 49 96 61 95C72 94 70 81 62 83C58 85 61 90 64 87C62 92 56 90 56 84L57 74Z" color="#ff7ad9" relleno="#ff3b9d" grosor={1.6} />
    </Dibujo>
  );
}

export function Bichos() {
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
