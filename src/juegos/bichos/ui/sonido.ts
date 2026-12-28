// Los sonidos de BICHOS. Nada depende solo de ellos: todo está también escrito.
import { crearAudio } from '../../../audio';
import { colorDe, type Color, type Suceso } from '../motor';

const audio = crearAudio('bichos-silencio');
export const { estaEnSilencio, silenciar, activar } = audio;
const { nota, golpe } = audio;

/** Antes del primer toque el navegador se niega a vibrar y deja un error en la consola. */
const vibrar = (patron: number | number[]) => {
  if (navigator.userActivation?.hasBeenActive) audio.vibrar(patron);
};

/** Cada color de bicho tiene su voz. */
const VOCES: Record<Color, () => void> = {
  rojo: () => nota('sawtooth', 220, 90, 0.3, 0.45),
  verde: () => nota('sine', 260, 120, 0.5, 0.6),
  azul: () => [0, 0.07, 0.14].forEach((t) => nota('square', 900, 1300, 0.05, 0.2, t)),
  amarillo: () => [392, 494].forEach((hz, i) => nota('triangle', hz, hz * 1.05, 0.2, 0.45, i * 0.12)),
  multi: () => [300, 450, 600, 800].forEach((hz, i) => nota('square', hz, hz * 1.3, 0.08, 0.2, i * 0.06)),
};

export function jugada(s: Suceso): void {
  switch (s.tipo) {
    case 'organo':
      return nota('triangle', 330, 660, 0.16, 0.5);
    case 'bicho':
      // El color del bicho se oye; si ya no está a la vista, manda el del órgano.
      VOCES[colorDe(s.organo)]();
      return golpe(0.06, 0.2);
    case 'medicina':
      return [660, 990].forEach((hz, i) => nota('sine', hz, hz, 0.25, 0.4, i * 0.09));
    case 'contagio':
      golpe(0.3, 0.6);
      return nota('sawtooth', 700, 120, 0.3, 0.3, 0.05);
    case 'ladron':
      return nota('triangle', 200, 1200, 0.3, 0.45);
    case 'trasplante':
      nota('triangle', 400, 800, 0.2, 0.4);
      return nota('triangle', 800, 400, 0.2, 0.4, 0.18);
    case 'error':
      return [200, 300, 450].forEach((hz, i) => nota('square', hz, hz * 2, 0.14, 0.25, i * 0.1));
    case 'guante':
      golpe(0.45, 0.5);
      return nota('sine', 500, 60, 0.6, 0.6);
    case 'descarte':
    case 'tiempo':
      return golpe(0.08, 0.25);
    case 'gana':
      return victoria();
  }
}

/** La carta que sale volando. */
export function soplo(): void {
  nota('sine', 300, 1100, 0.22, 0.12);
}

/** La carta que cae donde iba. */
export function caer(): void {
  golpe(0.09, 0.35);
  nota('sine', 170, 60, 0.18, 0.5);
}

export function miTurno(): void {
  [587, 880].forEach((hz, i) => nota('triangle', hz, hz, 0.2, 0.55, i * 0.13));
  vibrar(80);
}

export function teAfecta(): void {
  golpe(0.12, 0.5);
  nota('sawtooth', 180, 70, 0.4, 0.5);
  vibrar([60, 40, 60]);
}

export function apuro(): void {
  [0, 0.16].forEach((t) => nota('square', 1400, 1300, 0.07, 0.3, t));
  vibrar(40);
}

export function victoria(): void {
  [523, 659, 784, 1047].forEach((hz, i) => nota('square', hz, hz, i === 3 ? 0.8 : 0.18, 0.3, i * 0.14));
  vibrar([60, 60, 60, 60, 250]);
}
