// Sonidos de BINGO, sintetizados. Ninguno dice qué número salió.
import { crearAudio } from '../../../audio';

const audio = crearAudio('jdm:bingo:silencio');
export const { activar, silenciar, estaEnSilencio } = audio;

/** El bombo mezcla: golpecitos breves durante 700 ms. */
export function mezcla(): void {
  for (let i = 0; i < 14; i++) {
    const tono = 900 + Math.random() * 1400;
    audio.nota('triangle', tono, tono * 0.55, 0.035, 0.09 + Math.random() * 0.07, i * 0.048 + Math.random() * 0.012);
  }
}

/** Sale la bolilla: dos notas ascendentes. */
export function bolilla(): void {
  audio.nota('sine', 587, 587, 0.16, 0.2);
  audio.nota('sine', 880, 880, 0.3, 0.2, 0.12);
}

/** La ficha cae confirmada. */
export function marcar(): void {
  audio.golpe(0.06, 0.18);
  audio.nota('sine', 220, 90, 0.12, 0.3);
  audio.vibrar(15);
}

/** Tocó un número que no ha salido. */
export function castigo(): void {
  audio.nota('sawtooth', 160, 70, 0.35, 0.16);
  audio.vibrar([60, 50, 60]);
}

/** La figura quedó completa: ya se puede cantar. */
export function figura(): void {
  [523, 659, 784, 1047].forEach((f, i) => audio.nota('triangle', f, f, 0.22, 0.16, i * 0.07));
}

/** Alguien cantó BINGO. */
export function cantan(): void {
  [784, 784, 1175].forEach((f, i) => audio.nota('square', f, f, i === 2 ? 0.45 : 0.12, 0.09, i * 0.16));
  audio.vibrar([80, 60, 80]);
}

export function rechazado(): void {
  audio.nota('sine', 440, 415, 0.2, 0.18);
  audio.nota('sine', 311, 277, 0.35, 0.18, 0.2);
}

/** ¡BINGO!: la fanfarria de quien gana. */
export function bingo(): void {
  [523, 523, 523, 698].forEach((f, i) => audio.nota('triangle', f, f, i === 3 ? 0.5 : 0.11, 0.2, i * 0.13));
  [698, 880, 1047, 1397].forEach((f) => audio.nota('triangle', f, f, 1.1, 0.11, 0.62));
  audio.golpe(0.35, 0.14);
  audio.vibrar([80, 50, 80, 50, 200]);
}
