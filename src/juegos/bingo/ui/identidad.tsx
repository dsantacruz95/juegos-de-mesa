// BINGO en las pantallas comunes: una bolilla con cara y sus cinco compañeras de columna.
import { juegoDe } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';
import { COLORES, css } from '../escena/colores';

const TINTA = '#0b0718';

/** La bolilla de siempre, sin lo que lleva en el círculo blanco. */
function Bola({ color }: { color: string }) {
  return (
    <>
      <circle cx="50" cy="50" r="43" fill={color} stroke={TINTA} strokeWidth="3" />
      <path d="M12 64a43 43 0 0 0 76 0a50 50 0 0 1-76 0Z" fill={TINTA} opacity="0.32" />
      <circle cx="50" cy="51" r="30" fill="#fff" stroke={color} strokeWidth="2" />
      <path d="M20 34q7-15 22-20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" opacity="0.8" />
    </>
  );
}

function Bolilla({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="0 0 100 100" strokeLinecap="round" strokeLinejoin="round">
      <path d="M36 88q-9 1-12 7h18M64 88q9 1 12 7H58" fill="#ff7ee3" stroke={TINTA} strokeWidth="3" />
      <Bola color="#ff3bd4" />
      {/* Gorro de fiesta. */}
      <path d="M38 13 56-13 66 10q-13-5-28 3Z" fill="#22e6ff" stroke={TINTA} strokeWidth="3" />
      <path d="m45 3 17-2M50-5l8-1" stroke="#fff" strokeWidth="3.500" />
      <circle cx="56" cy="-14" r="5.500" fill="#ffc93b" stroke={TINTA} strokeWidth="2.500" />
      <Cara animo={animo} y={46} r={9} />
    </svg>
  );
}

const PIEZAS = [
  ['B', 7],
  ['I', 22],
  ['N', 40],
  ['G', 58],
  ['O', 71],
] as const;

export const IDENTIDAD_BINGO: Identidad = {
  apoyo: '#22e6ff',
  Personaje: Bolilla,
  piezas: PIEZAS.map(([letra, numero], i) => (
    <svg key={letra} viewBox="0 0 100 100" textAnchor="middle" fontWeight="900" fill="#14102e">
      <Bola color={css(COLORES[i]!)} />
      <text x="50" y="45" fontSize="20">
        {letra}
      </text>
      <text x="50" y="70" fontSize="29">
        {numero}
      </text>
    </svg>
  )),
  lema: juegoDe('bingo').lema,
  salas: ['Bingo de los domingos', 'El bingo de la tía', 'Hoy se canta bingo', 'La bolilla de la suerte', 'Nadie se me adelanta'],
  frases: {
    cargando: ['Dándole vueltas al bombo…', 'Puliendo las bolillas…', 'Afinando la voz…'],
    creando: ['Imprimiendo las cartillas…', 'Metiendo 75 bolillas al bombo…', 'Sacando los frejolitos para marcar…'],
    entrando: ['Eligiendo tu cartilla de la suerte…', 'Buscándote una silla…', 'Soplando la cartilla…'],
  },
  consejos: [
    'Nada se marca solo: escucha bien y toca tu número.',
    'Si tocas uno que no ha salido, esperas 3 segundos. Con cada error se duplica.',
    '¿No te gusta tu cartilla? Cámbiala antes de empezar.',
    'El botón BINGO se enciende cuando completas la figura. ¡Grítalo también!',
    'La casilla del centro ya viene marcada.',
    'B va del 1 al 15, I del 16 al 30, N del 31 al 45, G del 46 al 60 y O del 61 al 75.',
  ],
};
