// ¡Zas! en las pantallas comunes: el rayo del disco y las letras que se apagan.
import { juegoDe } from '../../../catalogo';
import { Cara } from '../../../ui/Cara';
import type { Animo, Identidad } from '../../../ui/identidad';

const RAYO = 'M56 5 17 52q-3 5 3 5h21l-8 34q-1 6 4 2l47-50q4-6-3-6H60l8-28q0-8-12-4Z';

function Rayo({ animo }: { animo: Animo }) {
  return (
    <svg viewBox="0 0 100 100" strokeLinejoin="round" strokeLinecap="round">
      <path d={RAYO} fill="none" stroke="#ffc93b" strokeWidth="16" opacity="0.22" />
      <path d={RAYO} fill="#ffc93b" stroke="#0b0718" strokeWidth="4" />
      <path d="M60 38h21q7 0 3 6L37 93q-5 4-4-2l3-13Z" fill="#ff8a3b" opacity="0.75" />
      <path d="M52 17 28 47" stroke="#fff" strokeWidth="5" opacity="0.8" />
      <Cara animo={animo} x={51} y={43} r={9.5} />
    </svg>
  );
}

const Letra = ({ letra, color }: { letra: string; color: string }) => (
  <svg viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="44" fill="#16123a" stroke={color} strokeWidth="7" />
    <text x="50" y="69" textAnchor="middle" fontSize="54" fontWeight="900" fill="#f4f2ff">
      {letra}
    </text>
  </svg>
);

export const IDENTIDAD_ZAS: Identidad = {
  apoyo: '#22e6ff',
  Personaje: Rayo,
  piezas: [
    <Letra key="z" letra="Z" color="#22e6ff" />,
    <Letra key="a" letra="A" color="#ff3bd4" />,
    <Letra key="s" letra="S" color="#b6ff3b" />,
    <Letra key="m" letra="M" color="#ffc93b" />,
    <Letra key="p" letra="P" color="#a98bff" />,
  ],
  lema: juegoDe('zas').lema,
  salas: ['A ver quién piensa más rápido', 'La lengua más veloz', 'Diez segundos y ya', 'Duelo de palabras', 'No vale repetir'],
  frases: {
    cargando: ['Cargando el rayo…', 'Ordenando el abecedario…', 'Afilando las palabras…'],
    creando: ['Prendiendo las 20 letras…', 'Dándole cuerda al reloj…', 'Enchufando el disco…'],
    entrando: ['Volando como rayo…', 'Tocando la puerta…', 'Calentando la lengua…'],
  },
  consejos: [
    'Tienes 10 segundos por turno: suelta lo primero que se te ocurra.',
    'Deja las letras fáciles para el final: las vas a necesitar.',
    '¿No te convence una palabra? Impúgnala antes de 5 segundos y que vote el resto.',
    'Si la palabra no vale, la letra vuelve y quien la escribió lo intenta otra vez.',
    'Gana la partida quien llegue primero a 3 puntos.',
  ],
};
