// Sonidos de El Impostor. Ninguna función recibe quién es nadie: suena igual para todos.
import { crearAudio } from '../../../audio';

const audio = crearAudio('impostor-silencio');
export const { activar, silenciar, estaEnSilencio } = audio;

/** Presionar la carta: roce corto y una nota que sube. */
export function voltear(): void {
  audio.golpe(0.07, 0.12);
  audio.nota('sine', 260, 520, 0.14, 0.14);
  audio.vibrar(15);
}

export function tapar(): void {
  audio.nota('sine', 420, 220, 0.12, 0.1);
}

export function pasar(): void {
  audio.golpe(0.16, 0.16);
}

/** Cada cuarto de "Revelar". */
export function carga(parte: number): void {
  audio.nota('triangle', 180 + parte * 320, 240 + parte * 380, 0.22, 0.16);
}

export function revelar(): void {
  audio.nota('sine', 130, 55, 0.6, 0.5);
  audio.golpe(0.3, 0.2);
  [392, 494, 587, 784].forEach((f, i) => audio.nota('triangle', f, f, 0.9, 0.14, 0.12 + i * 0.05));
  audio.vibrar([60, 40, 160]);
}

/** Se acabó el reloj. */
export function tiempo(): void {
  [0, 0.25, 0.5].forEach((despues) => audio.nota('square', 660, 660, 0.18, 0.16, despues));
  audio.vibrar([200, 100, 200]);
}
