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
  // No hay bicho gris: el Riñón robot no los admite.
  gris: () => golpe(0.06, 0.2),
  multi: () => [300, 450, 600, 800].forEach((hz, i) => nota('square', hz, hz * 1.3, 0.08, 0.2, i * 0.06)),
};

export function jugada(s: Suceso): void {
  switch (s.tipo) {
    case 'organo':
      return colorDe(s.organo) === 'gris' ? metal() : nota('triangle', 330, 660, 0.16, 0.5);
    case 'bicho':
      if (s.fuerte) mutante();
      // El color del bicho se oye; si ya no está a la vista, manda el del órgano.
      VOCES[colorDe(s.organo)]();
      return golpe(0.06, 0.2);
    case 'burbuja':
      return boing();
    case 'frasco':
      return [1400, 1900].forEach((hz, i) => nota('sine', hz, hz, 0.3, 0.25, i * 0.07));
    case 'cafecito':
      return [330, 440, 550, 660, 880, 1100].forEach((hz, i) => nota('square', hz, hz * 1.15, 0.06, 0.2, i * 0.055));
    case 'trueque':
      nota('sine', 300, 900, 0.3, 0.3);
      return nota('sine', 900, 300, 0.3, 0.3, 0.25);
    case 'sin_efecto':
      golpe(0.4, 0.18);
      return nota('sine', 320, 90, 0.5, 0.3);
    case 'medicina':
      if (s.fuerte) return mega();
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

/** El Riñón robot: dos golpes de chapa. */
function metal(): void {
  [0, 0.11].forEach((t) => {
    nota('square', 1250, 1210, 0.22, 0.14, t);
    nota('triangle', 1870, 1840, 0.3, 0.2, t);
  });
}

/** El chispazo del bicho mutante, encima de la voz de su color. */
function mutante(): void {
  golpe(0.16, 0.55);
  [0, 0.05, 0.1].forEach((t) => nota('sawtooth', 1800, 90, 0.09, 0.35, t));
  nota('sine', 120, 40, 0.45, 0.7, 0.05);
}

/** La megamedicina: inyecta y el escudo se cierra. */
function mega(): void {
  nota('sine', 250, 1000, 0.35, 0.35);
  nota('square', 1568, 1568, 0.3, 0.2, 0.38);
  nota('triangle', 2093, 2093, 0.45, 0.3, 0.38);
}

/** El ataque que rebota en una Burbuja. */
function boing(): void {
  nota('sine', 170, 640, 0.16, 0.55);
  nota('sine', 640, 210, 0.3, 0.4, 0.15);
}

/** La tapa del frasco. */
export function clac(): void {
  golpe(0.04, 0.55);
  nota('square', 1900, 500, 0.06, 0.3);
}

/** El reloj de la carta en el aire: sube con cada paso y es igual para todos. */
export function tictac(paso: number): void {
  const hz = (paso % 2 ? 620 : 830) * (1 + paso * 0.055);
  nota('triangle', hz, hz * 0.8, 0.05, 0.14 + paso * 0.008);
}

/** Las caras hacen un rebote; las frases, dos toques. */
export function emote(cara: boolean): void {
  if (cara) {
    nota('sine', 420, 880, 0.12, 0.35);
    return nota('sine', 880, 540, 0.16, 0.3, 0.1);
  }
  [740, 988].forEach((hz, i) => nota('triangle', hz, hz, 0.07, 0.3, i * 0.08));
}

/** Canción de cuna para cuando Viti se duerme. `despues`, en segundos, lo que tarda en cerrar los ojos. */
export function cuna(despues = 0): void {
  [659, 784, 587, 659, 523].forEach((hz, i) => nota('sine', hz, hz * 0.995, i === 4 ? 0.9 : 0.42, 0.22, despues + i * 0.3));
}

/** Ronquido muy suave: toma aire y lo suelta. */
export function ronquido(): void {
  nota('triangle', 70, 125, 0.6, 0.1);
  nota('sine', 190, 90, 0.8, 0.07, 0.75);
}

export function risita(): void {
  [880, 1175, 988, 1319, 1109].forEach((hz, i) => nota('triangle', hz, hz * 1.12, 0.07, 0.25, i * 0.08));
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
