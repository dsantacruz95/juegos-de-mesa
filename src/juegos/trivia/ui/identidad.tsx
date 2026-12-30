// Trivia en las pantallas comunes: la ruleta con cara y su banda.
import { juegoDe } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';
import { BANDA } from '../materias';
import { RULETA } from '../motor';
import { Personaje } from './Personaje';

const TINTA = '#0b0718';

const punto = (grados: number, radio: number) => {
  const a = (grados * Math.PI) / 180;
  return `${(50 + radio * Math.cos(a)).toFixed(2)} ${(52 + radio * Math.sin(a)).toFixed(2)}`;
};

export function RuletaConCara({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="-4 -14 108 116" strokeLinecap="round" strokeLinejoin="round" stroke={TINTA}>
      <path d="M33 90q-10 1-12 9h20M67 90q10 1 12 9H59" fill="#ff9a3c" strokeWidth="3.500" />
      <circle cx="50" cy="52" r="45" fill="#4a38b0" strokeWidth="3.500" />
      <g strokeWidth="2">
        {RULETA.map((casilla, i) => (
          <path key={casilla} d={`M50 52L${punto(i * 45, 38)}A38 38 0 0 1 ${punto((i + 1) * 45, 38)}Z`} fill={BANDA[casilla].color} />
        ))}
      </g>
      <g stroke="none" fill="#fff3c4">
        {RULETA.map((casilla, i) => {
          const [x, y] = punto(i * 45 + 22.5, 41.5).split(' ');
          return <circle key={casilla} cx={x} cy={y} r="2.200" />;
        })}
      </g>
      <circle cx="50" cy="52" r="25" fill="#ff9a3c" strokeWidth="3.500" />
      <path d="M31 44q4-12 16-14" fill="none" stroke="#fff" strokeWidth="4" opacity="0.8" />
      <path d="M50 16Q44 4 40-3Q41-11 50-11Q59-11 60-3Q56 4 50 16Z" fill="#fff" strokeWidth="3.500" />
      <circle cx="50" cy="-3" r="3.500" fill="#ff3bd4" strokeWidth="2.200" />
      <Cara animo={animo} y={49} r={7.5} />
    </svg>
  );
}

export const IDENTIDAD_TRIVIA: Identidad = {
  apoyo: '#b07bff',
  Personaje: RuletaConCara,
  piezas: (['peru', 'ciencia', 'deporte', 'historia', 'cine', 'mundo'] as const).map((de) => <Personaje key={de} de={de} />),
  lema: juegoDe('trivia').lema,
  salas: ['Los sabelotodo', 'La sé, la sé', 'Pregunta que respondo', 'Cerebros en llamas', 'La revancha del saber'],
  frases: {
    cargando: ['Despertando a la banda…', 'Aceitando la ruleta…', 'Quitándole el polvo a los libros…'],
    creando: ['Barajando las preguntas…', 'Prendiendo los focos…', 'Probando la flecha…'],
    entrando: ['Guardándote un sitio…', 'Afilando la memoria…', 'Repasando para el examen…'],
  },
  consejos: [
    'Aunque no tengas la ruleta, respondes igual: cada acierto prende un foco.',
    'Con la ruleta, acertar vale dos focos.',
    'Guarda tu «Quita dos» para cuando vayas por un personaje.',
    'La casilla de Viti te lleva directo por un personaje.',
    'Con el teclado también puedes responder: A, B, C o D.',
    '¿Son muchos? Por equipos se ponen de acuerdo antes de responder.',
  ],
};
