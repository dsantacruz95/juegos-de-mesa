// Los sonidos de Ocho locos. Nada depende solo de ellos: todo está también escrito.
import { createElement, useState } from 'react';
import { crearAudio } from '../../../audio';
import { cartaDe, type Color, type Suceso } from '../motor';

const audio = crearAudio('ocho-locos-silencio');
export const { estaEnSilencio, silenciar, activar } = audio;
const { nota, golpe } = audio;

// El navegador no deja sonar antes de que la persona toque: el primer toque o tecla abre el audio.
if (typeof window !== 'undefined') for (const toque of ['pointerdown', 'keydown']) window.addEventListener(toque, activar, true);

/** Antes del primer toque el navegador se niega a vibrar y deja un error en la consola. */
const vibrar = (patron: number | number[]) => {
  if (!estaEnSilencio() && navigator.userActivation?.hasBeenActive) audio.vibrar(patron);
};

/** Cada color suena distinto al caer. */
const TONOS: Record<Color, number> = { fucsia: 523, cian: 659, lima: 440, ambar: 349 };

function carta(s: Extract<Suceso, { tipo: 'juega' }>): void {
  const { tipo } = cartaDe(s.carta);
  golpe(0.07, 0.35);
  if (tipo === 'loco') return [392, 523, 659, 988].forEach((hz, i) => nota('triangle', hz, hz * 1.02, 0.18, 0.4, i * 0.09));
  if (tipo === 'mas2') {
    // Más grave y lleno cuanto más se acumula.
    const hz = 150 + (s.castigo ?? 2) * 6;
    return [0, 0.13].forEach((t) => nota('sawtooth', hz, hz * 0.45, 0.2, 0.45, t));
  }
  if (tipo === 'loco4') return nota('sawtooth', 620 + (s.castigo ?? 4) * 20, 70, 0.8, 0.4);
  const hz = TONOS[s.color];
  nota('triangle', hz, hz * 0.85, 0.12, 0.4);
}

/** El porrazo del +4, cuando la carta toca la mesa. */
function porrazo(castigo: number): void {
  golpe(0.4, 0.8);
  nota('sine', 130 + castigo * 4, 35, 0.6, 0.8);
}

/** Lo que suena con cada suceso. `en`, en ms: lo que falta para que se vea. */
export function sonar(s: Suceso, en = 0): void {
  if (en > 0) return void setTimeout(() => sonar(s), en);
  switch (s.tipo) {
    case 'empieza':
      for (let i = 0; i < 7; i++) setTimeout(() => golpe(0.05, 0.22), i * 190);
      return;
    case 'juega':
      carta(s);
      if (cartaDe(s.carta).tipo === 'loco4') setTimeout(() => porrazo(s.castigo ?? 4), 860);
      return;
    case 'roba':
      // Un roce por carta: igual sirva o no.
      for (let i = 0; i < Math.min(s.cuantas, 8); i++) setTimeout(() => golpe(0.05, 0.25), i * 85);
      return;
    case 'salta':
      return nota('square', 392, 784, 0.16, 0.3);
    case 'vuelta':
      nota('sine', 900, 300, 0.25, 0.4);
      return nota('sine', 300, 900, 0.25, 0.4, 0.22);
    case 'baraja':
      for (let i = 0; i < 6; i++) setTimeout(() => golpe(0.04, 0.18), i * 60);
      return;
    case 'grito':
      [880, 1175, 1568].forEach((hz, i) => nota('square', hz, hz, i === 2 ? 0.45 : 0.14, 0.45, i * 0.1));
      return vibrar([50, 40, 120]);
    case 'pillado':
      [0, 0.18].forEach((t) => nota('sawtooth', 233, 220, 0.16, 0.5, t));
      return vibrar([60, 40, 60]);
    case 'acusa_mal':
      nota('triangle', 392, 370, 0.22, 0.45);
      return nota('triangle', 294, 196, 0.45, 0.45, 0.22);
    case 'gana':
      [523, 659, 784, 1047].forEach((hz, i) => nota('square', hz, hz, i === 3 ? 0.8 : 0.18, 0.3, i * 0.14));
      return vibrar([60, 60, 60, 60, 250]);
  }
}

/** La campanita de que me toca. */
export function miTurno(en = 0): void {
  if (en > 0) return void setTimeout(miTurno, en);
  [587, 880].forEach((hz, i) => nota('triangle', hz, hz, 0.2, 0.55, i * 0.13));
  vibrar(80);
}

/** El botón de silencio; se recuerda en este equipo. */
export function BotonSonido({ className }: { className?: string }) {
  const [silencio, poner] = useState(estaEnSilencio);
  const icono = createElement(
    'svg',
    { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
    createElement('path', { d: 'M4 9h4l5-4v14l-5-4H4Z' }),
    createElement('path', { d: silencio ? 'M16 9l6 6M22 9l-6 6' : 'M16 9q2.5 3 0 6M19 6q5 6 0 12' }),
  );
  return createElement(
    'button',
    {
      type: 'button',
      className,
      'aria-label': silencio ? 'Activar el sonido' : 'Silenciar',
      onClick: () => {
        silenciar(!silencio);
        activar();
        poner(!silencio);
      },
    },
    icono,
  );
}
