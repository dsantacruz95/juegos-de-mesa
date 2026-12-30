// El giro de la ruleta: solo depende de la casilla y de la hora de quien dirige, así que en todas las pantallas va
// igual y para en el mismo sitio. Ángulos en radianes, contra el reloj; la flecha apunta desde arriba.
import { avance } from '../../../escena/curvas';
import { GIRO_MS, RULETA } from '../motor/constantes';

const VUELTA = 2 * Math.PI;
export const PASO = VUELTA / RULETA.length;
const FLECHA = Math.PI / 2;
const VUELTAS = 3;
/** Lo que falta hasta `GIRO_MS` es para ver dónde cayó. */
export const RUEDA_MS = GIRO_MS - 1_200;

export interface Giro {
  /** El lugar en `RULETA` donde para. */
  casilla: number;
  /** Cambia de un giro a otro: dentro de su casilla no para siempre en el mismo punto. */
  semilla: number;
}

const positivo = (angulo: number) => ((angulo % VUELTA) + VUELTA) % VUELTA;

/** Qué casilla queda bajo la flecha. */
export const casillaEn = (angulo: number) => Math.floor(positivo(FLECHA - angulo) / PASO) % RULETA.length;

/** Entre -0.32 y 0.32 de una casilla: nunca tan cerca del borde que se dude. */
const corrida = (semilla: number) => (((semilla * 0.618034) % 1) - 0.5) * 0.64;

/** Quieta, antes de girar: Viti queda bajo la flecha. */
export const REPOSO = FLECHA - (RULETA.indexOf('viti') + 0.5) * PASO;

export const finDe = ({ casilla, semilla }: Giro) => {
  const fin = FLECHA - (casilla + 0.5 + corrida(semilla)) * PASO;
  return REPOSO - VUELTAS * VUELTA - positivo(REPOSO - fin);
};

/** Arranca con el empujón y se va frenando. */
const frena = (p: number) => 1 - (1 - p) ** 2.4;

/** `t`: los ms desde que empezó a girar. */
export const anguloEn = (giro: Giro, t: number) => REPOSO + (finDe(giro) - REPOSO) * frena(avance(t, 0, RUEDA_MS));

/** Los ms en que un borde pasa por la flecha, para los toques que suenan. */
export function toques(giro: Giro): number[] {
  const van: number[] = [];
  const total = REPOSO - finDe(giro);
  for (let pasado = PASO / 2; pasado < total; pasado += PASO) van.push(RUEDA_MS * (1 - (1 - pasado / total) ** (1 / 2.4)));
  return van;
}
