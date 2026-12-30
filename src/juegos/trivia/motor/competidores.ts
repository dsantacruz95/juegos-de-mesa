// Quiénes compiten y cómo van. La pantalla usa las mismas cuentas.
import { MATERIAS, type Materia } from '../preguntas/tipos';
import type { Competidor, Jugador, Partida } from './tipos';

export const idDeEquipo = (equipo: number) => `e${equipo}`;

export const competidorDe = <C extends Pick<Competidor, 'miembros'>>(competidores: readonly C[], jugadorId: string | null): C | undefined =>
  jugadorId === null ? undefined : competidores.find((k) => k.miembros.includes(jugadorId));

export const faltanDe = ({ personajes }: Pick<Competidor, 'personajes'>): Materia[] => MATERIAS.filter((m) => !personajes.includes(m));

/** Con más personajes va primero; si empatan, con más focos. */
export const puntaje = ({ personajes, focos }: Pick<Competidor, 'personajes' | 'focos'>) => personajes.length * 10 + focos;

/** De primero a último, para las tablas. */
export const ordenados = <C extends Pick<Competidor, 'personajes' | 'focos'>>(competidores: readonly C[]): C[] =>
  [...competidores].sort((a, b) => puntaje(b) - puntaje(a));

export const conectadosDe = (k: Pick<Competidor, 'miembros'>, jugadores: readonly Pick<Jugador, 'id' | 'conectado'>[]): string[] =>
  k.miembros.filter((id) => jugadores.some((j) => j.id === id && j.conectado));

/** Por equipos hay competidores que no llevan el id de una persona. */
export const esEquipo = (k: Pick<Competidor, 'nombre'>) => k.nombre === '';

/** La opción más votada. En un empate manda el capitán; si no votó por ninguna, la que llegó primero. */
export function respuestaDe(k: Competidor, respuestas: Record<string, number>): number | null {
  const votos = Object.entries(respuestas).filter(([id]) => k.miembros.includes(id));
  if (!votos.length) return null;
  const cuenta = new Map<number, number>();
  for (const [, opcion] of votos) cuenta.set(opcion, (cuenta.get(opcion) ?? 0) + 1);
  const mas = Math.max(...cuenta.values());
  const empatadas = [...cuenta].filter(([, n]) => n === mas).map(([opcion]) => opcion);
  const delCapitan = respuestas[k.capitan];
  return delCapitan !== undefined && empatadas.includes(delCapitan) ? delCapitan : empatadas[0]!;
}

/** Quienes van a responder y siguen conectados. */
export const respondenDe = (p: Partida, jugadores: readonly Jugador[]): string[] =>
  p.competidores.filter((k) => k.id in p.va).flatMap((k) => conectadosDe(k, jugadores));
