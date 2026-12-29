// Los sonidos de Ludo, sintetizados. Nada depende solo de ellos: todo está también escrito.
import { crearAudio } from '../../../audio';
import type { ListaDeEmotes } from '../../../ui/emotes/Emotes';
import { FRASES_NEON } from '../../../ui/emotes/frasesNeon';
import { CARAS_NEON } from '../../../ui/emotes/neon';
import { rodar } from '../escena/fisica';
import { BASE, caminaMs, DADO_MS, META, type Suceso } from '../motor';
import type { Objeto } from '../escena/listaDeObjetos';

const audio = crearAudio('jdm:ludo:silencio');
export const { estaEnSilencio, silenciar, activar } = audio;
const { nota, golpe } = audio;

/** Antes del primer toque el navegador se niega a vibrar y deja un error en la consola. */
export const vibrar = (patron: number | number[]) => {
  if (navigator.userActivation?.hasBeenActive) audio.vibrar(patron);
};

export const miTurno = () => [660, 880].forEach((hz, i) => nota('sine', hz, hz, 0.18, 0.4, i * 0.14));

export const ganar = () => [523, 659, 784, 1047, 784, 1047].forEach((hz, i) => nota('triangle', hz, hz, 0.26, 0.45, i * 0.13));

/** El sonido de un suceso que empieza ahora. Devuelve cómo cortar lo que quedó programado. */
export function jugada(s: Suceso): () => void {
  const plazos: ReturnType<typeof setTimeout>[] = [];
  const luego = (ms: number, f: () => void) => plazos.push(setTimeout(f, ms));
  if (s.tipo === 'dado') {
    // Los mismos rebotes que se ven: el dado de todas las pantallas sale de la misma semilla.
    for (const { p, fuerza } of rodar(s.id, 1, 6).golpes) luego(p * DADO_MS, () => golpe(0.05, Math.min(0.6, 0.1 + fuerza / 20)));
  } else if (s.tipo === 'mueve') {
    const camina = caminaMs(s);
    const pasos = s.de === BASE ? 1 : s.a - s.de;
    for (let i = 0; i < pasos; i++) {
      const hz = 330 * 2 ** (i / 6);
      nota('triangle', hz, hz * 1.04, 0.1, 0.3, (i * camina) / pasos / 1000);
    }
    if (s.come.length) {
      luego(camina, () => {
        golpe(0.25, 0.7);
        nota('sine', 900, 140, 0.8, 0.3, 0.05);
        vibrar(80);
      });
    }
    if (s.a === META) [784, 988, 1175].forEach((hz, i) => nota('sine', hz, hz, 0.25, 0.4, camina / 1000 + i * 0.1));
  }
  return () => plazos.forEach(clearTimeout);
}

const OBJETOS: Record<Objeto, () => void> = {
  // Palmada, chapoteo, beso, agua y pastelazo.
  0: () => golpe(0.09, 0.8),
  1: () => {
    golpe(0.2, 0.45);
    nota('sine', 260, 80, 0.25, 0.4);
  },
  2: () => nota('sine', 500, 1600, 0.14, 0.45),
  3: () => {
    golpe(0.35, 0.3);
    nota('sine', 900, 250, 0.3, 0.3);
  },
  4: () => {
    golpe(0.3, 0.55);
    nota('triangle', 180, 70, 0.3, 0.5);
  },
};
export const objeto = (o: Objeto) => OBJETOS[o]();

/** Las caras y frases de Ludo. El silencio de aquí es el de los emotes y lo que se lanza, aparte del sonido. */
export const EMOTES_DE_LUDO: ListaDeEmotes = {
  caras: CARAS_NEON,
  frases: FRASES_NEON,
  silencio: 'jdm:ludo:emotes-silencio',
  sonar: (esCara) => nota('sine', esCara ? 700 : 520, esCara ? 1100 : 660, 0.14, 0.3),
};
