// Los sonidos del modo mesa.
import { crearAudio } from '../../../audio';

const audio = crearAudio('zas-mesa-silencio');
export const { estaEnSilencio, silenciar, activar } = audio;
const { nota, golpe, vibrar } = audio;

export const tic = (par: boolean, urgente: boolean) =>
  nota('square', par ? 1500 : 1100, par ? 1400 : 1000, 0.05, urgente ? 0.35 : 0.12);

export function toque(): void {
  nota('triangle', 320, 900, 0.14, 0.6);
  golpe(0.05, 0.25);
  vibrar(30);
}

/** Un golpe grave que crece del 3 al 1, con la nota encima. */
export function cuenta(paso: number): void {
  nota('sine', 130, 40, 0.45, 1 - paso * 0.18);
  golpe(0.08, 0.5 - paso * 0.1);
  nota('square', 880 - paso * 110, 880 - paso * 110, 0.22, 0.25);
  vibrar(90 - paso * 20);
}

export function zas(): void {
  // Remate: el golpe más hondo y largo de la cuenta.
  nota('sine', 160, 30, 0.9, 1);
  golpe(0.45, 0.7);
  nota('sawtooth', 1400, 110, 0.5, 0.45);
  nota('square', 440, 880, 0.3, 0.25, 0.04);
  vibrar(120);
}

export function bocina(): void {
  for (const hz of [146, 185, 220]) nota('sawtooth', hz, hz * 0.94, 0.9, 0.35);
  golpe(0.25, 0.5);
  vibrar([200, 80, 300]);
}

export function victoria(): void {
  [523, 659, 784, 1047].forEach((hz, i) => nota('square', hz, hz, i === 3 ? 0.8 : 0.18, 0.3, i * 0.14));
  vibrar([60, 60, 60, 60, 250]);
}
