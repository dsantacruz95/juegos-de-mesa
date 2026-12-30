// Lo que se dice en Trivia. Breve, de tú y sin nombres de personas que no estén en la sala.
import { BANDA } from '../materias';
import { esEquipo, idDeEquipo, MAX_EQUIPOS, METAS, type Competidor, type MotivoLocal, type MotivoNegado, type Opciones } from '../motor';

type Meta = (typeof METAS)[number];

export const DURACION: Record<Meta, string> = { 7: 'unos 15 minutos', 4: 'unos 8 minutos' };

export const REGLAS: readonly string[] = [
  'Quien tiene la ruleta la gira. Cae en una de las siete materias o en la casilla de Viti.',
  'Todos responden la misma pregunta a la vez, cada quien en su celular.',
  'Acertar prende un foco; con la ruleta, dos. Fallar no te quita nada, pero la ruleta pasa a otro.',
  'Si aciertas con la ruleta, giras otra vez: hasta tres seguidas, o dos si juegan más de diez.',
  'Con tres focos, tu siguiente pregunta es por el personaje que elijas. Si aciertas, te lo llevas y tus focos vuelven a cero. Si fallas, te quedan dos.',
  'La casilla de Viti te lleva directo por un personaje, sin gastar focos.',
  '«Quita dos» borra dos opciones malas. Tienes uno por partida.',
  'Gana quien junta primero a los siete, o a cuatro en la partida corta. Si dos llegan a la vez, desempatan.',
  'Por equipos vale lo más votado. Si hay empate, decide quien lleva el turno en su equipo.',
  'Es para jugar en confianza: el equipo de quien creó la sala tiene las respuestas guardadas.',
];

/** Vacío: no hace falta decir nada. */
export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  a_destiempo: 'Llegó tarde: ya se había cerrado.',
  no_te_toca: '',
  no_juegas: 'Entras en la siguiente pregunta.',
  sin_comodin: 'Ya usaste tu «Quita dos».',
  en_curso: 'La partida ya empezó.',
  en_pausa: 'Estamos esperando a que vuelva alguien.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores para empezar.',
  faltan_equipos: 'Se necesita gente en dos equipos por lo menos.',
  no_existe: 'Esa persona ya no está en la sala.',
  sin_senal: 'Sin conexión: espera un momento.',
};

export const EQUIPOS: readonly { nombre: string; color: string }[] = [
  { nombre: 'Los Causas', color: '#22e6ff' },
  { nombre: 'La Mancha', color: '#ff3bd4' },
  { nombre: 'Los Patas', color: '#b6ff3b' },
  { nombre: 'La Collera', color: '#ffc93b' },
].slice(0, MAX_EQUIPOS);

/** Los de cada asiento, para reconocerse de lejos. */
const ASIENTOS = ['#ff9a3c', '#22e6ff', '#b6ff3b', '#ff3bd4', '#ffc93b', '#b07bff', '#35f0a0', '#ff4d6a'];

const equipoDe = (k: Pick<Competidor, 'id'>) => EQUIPOS.find((_, i) => idDeEquipo(i) === k.id)!;
export const nombreDe = (k: Pick<Competidor, 'id' | 'nombre'>) => (esEquipo(k) ? equipoDe(k).nombre : k.nombre);
/** `lugar`: su puesto en la ronda, que no cambia en toda la partida. */
export const colorDe = (k: Pick<Competidor, 'id' | 'nombre'>, lugar: number) => (esEquipo(k) ? equipoDe(k).color : ASIENTOS[lugar % ASIENTOS.length]!);

export const nombreDeModo = ({ equipos }: Opciones) => (equipos ? `${equipos} equipos` : 'Todos contra todos');
export const nombreDeMeta = (meta: Meta) => (meta === 7 ? 'Completa: 7 personajes' : 'Corta: 4 personajes');

const lista = new Intl.ListFormat('es', { type: 'conjunction' });
export const unir = (nombres: readonly string[]) => lista.format(nombres);

export const conArticulo = (n: number) => (n === 1 ? '1 foco' : `${n} focos`);
export const LETRAS = ['A', 'B', 'C', 'D'] as const;

export const delPersonaje = (materia: keyof typeof BANDA) => BANDA[materia].personaje;
