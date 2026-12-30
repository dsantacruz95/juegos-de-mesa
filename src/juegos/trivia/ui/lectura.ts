// La partida leída desde una pantalla: qué me toca, por qué voy y cuál es mi pregunta.
import { competidorDe, esEquipo, MAX_FOCOS, type Competidor, type Va } from '../motor';
import type { Materia } from '../preguntas/tipos';
import type { PartidaPublica, PreguntaPublica, Solucion, VistaTrivia } from '../red/mensajes';
import { colorDe, nombreDe } from './textos';

export interface Lectura {
  mio: Competidor | undefined;
  /** Llevo el turno en mi equipo; suelto, siempre. */
  mando: boolean;
  /** Quien tiene la ruleta. */
  turno: Competidor;
  /** La ruleta es mía o de mi equipo. */
  meToca: boolean;
  va: Va | undefined;
  /** La que se lee en esta pantalla. */
  pregunta: PreguntaPublica | null;
  materia: Materia | null;
  solucion: Solucion | null;
  /** Solo la veo yo, o mi equipo. */
  propia: boolean;
  /** Junté tres focos y me toca decir por quién voy, sin ser quien gira. */
  eligeAntes: boolean;
  color(k: Competidor): string;
}

export function leer(estado: VistaTrivia, partida: PartidaPublica, yo: string | null): Lectura {
  const { competidores, mia } = estado;
  const mio = competidorDe(competidores, yo);
  const turno = competidores.find((k) => k.id === partida.turno.de) ?? competidores[0]!;
  const va = mio && partida.va[mio.id];
  const propia = !!mia?.pregunta;
  const esMia = mio === turno;
  return {
    mio,
    mando: !!mio && mio.capitan === yo,
    turno,
    meToca: esMia && !partida.desempate,
    va,
    pregunta: mia?.pregunta ?? estado.pregunta,
    materia: propia ? va!.materia : partida.materia,
    solucion: propia ? mia.solucion : estado.solucion,
    propia,
    eligeAntes: !!mio && mio.focos === MAX_FOCOS && !partida.desempate && partida.fase !== 'pregunta' && !(esMia && partida.fase === 'elige'),
    color: (k) => colorDe(k, competidores.indexOf(k)),
  };
}

export const esDePersonaje = (por: Va['por'] | undefined) => por === 'personaje' || por === 'viti';

/** «Ana tiene», «Los Causas tienen». */
export const concuerda = (k: Competidor, uno: string, varios: string) => {
  const nombre = nombreDe(k);
  return `${nombre} ${esEquipo(k) && nombre.startsWith('Los ') ? varios : uno}`;
};
