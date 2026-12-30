// Los sonidos de Trivia, sintetizados. Nada depende solo de ellos: todo está también escrito.
import { crearAudio } from '../../../audio';
import type { ListaDeEmotes } from '../../../ui/emotes/Emotes';
import { CARAS_NEON } from '../../../ui/emotes/neon';
import { RUEDA_MS, toques, type Giro } from '../escena/giro';

const audio = crearAudio('jdm:trivia:silencio');
export const { estaEnSilencio, silenciar, activar } = audio;
const { nota, golpe } = audio;

/** Antes del primer toque el navegador se niega a vibrar y deja un error en la consola. */
const vibrar = (patron: number | number[]) => {
  if (navigator.userActivation?.hasBeenActive) audio.vibrar(patron);
};

/** Entre dos toques de la flecha: más seguidos ya no se distinguen. */
const ENTRE_TOQUES_MS = 45;

/** La flecha golpea cada borde que pasa, `t` ms después de empezar. Devuelve cómo cortarlo. */
export function giro(g: Giro, t: number): () => void {
  const plazos: ReturnType<typeof setTimeout>[] = [];
  let ultimo = -Infinity;
  for (const ms of toques(g)) {
    if (ms < t || ms - ultimo < ENTRE_TOQUES_MS) continue;
    ultimo = ms;
    const agudo = 1_500 - 700 * (ms / RUEDA_MS);
    plazos.push(setTimeout(() => nota('triangle', agudo, agudo * 0.6, 0.04, 0.22), ms - t));
  }
  return () => plazos.forEach(clearTimeout);
}

/** La ruleta paró. */
export const paro = () => [659, 988].forEach((hz, i) => nota('triangle', hz, hz, 0.28, 0.3, i * 0.09));

export const miTurno = () => {
  [660, 880].forEach((hz, i) => nota('sine', hz, hz, 0.18, 0.4, i * 0.14));
  vibrar(60);
};

export const pregunta = () => [523, 784].forEach((hz, i) => nota('sine', hz, hz, 0.16, 0.25, i * 0.1));

/** Los últimos segundos. */
export const apura = () => nota('square', 880, 880, 0.05, 0.07);

export const elegir = () => {
  golpe(0.04, 0.2);
  nota('sine', 440, 620, 0.09, 0.28);
};

export const acierto = () => {
  [659, 784, 1047].forEach((hz, i) => nota('triangle', hz, hz, 0.24, 0.32, i * 0.08));
  vibrar(40);
};

export const fallo = () => [330, 262].forEach((hz, i) => nota('sine', hz, hz * 0.96, 0.26, 0.26, i * 0.15));

/** Alguien se llevó un personaje. */
export const personaje = () => [523, 659, 784, 1047, 1319].forEach((hz, i) => nota('triangle', hz, hz, 0.3, 0.34, i * 0.09));

export const ganar = () => [523, 659, 784, 1047, 784, 1047].forEach((hz, i) => nota('triangle', hz, hz, 0.26, 0.45, i * 0.13));

/** Las caras y frases de Trivia. */
export const EMOTES_DE_TRIVIA: ListaDeEmotes = {
  caras: CARAS_NEON.slice(0, 8),
  frases: ['¡Me la sé!', 'Uy, difícil', '¡Vamos!', '¡Casi!', '¿En serio?', '¡Esa era fácil!'],
  silencio: 'jdm:trivia:emotes-silencio',
  sonar: (esCara) => nota('sine', esCara ? 700 : 520, esCara ? 1100 : 660, 0.14, 0.3),
};
