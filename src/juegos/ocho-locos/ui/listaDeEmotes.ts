// Las caras de neón y las frases. Por la red viaja el número, así que el orden no cambia.
import { crearAudio } from '../../../audio';
import type { ListaDeEmotes } from '../../../ui/emotes/Emotes';
import { FRASES_NEON } from '../../../ui/emotes/frasesNeon';
import { CARAS_NEON } from '../../../ui/emotes/neon';
import { estaEnSilencio } from './sonido';

const audio = crearAudio('ocho-locos-silencio');

export const LISTA_DE_EMOTES: ListaDeEmotes = {
  caras: CARAS_NEON,
  frases: FRASES_NEON,
  silencio: 'ocho-locos-sin-emotes',
  sonar(esCara) {
    // El silencio es el del juego, que se cambia en otro botón.
    if (estaEnSilencio() || !navigator.userActivation?.hasBeenActive) return;
    audio.silenciar(false);
    audio.activar();
    if (esCara) {
      audio.nota('sine', 420, 880, 0.12, 0.35);
      return audio.nota('sine', 880, 540, 0.16, 0.3, 0.1);
    }
    [740, 988].forEach((hz, i) => audio.nota('triangle', hz, hz, 0.07, 0.3, i * 0.08));
  },
  noTapar: 'ul[aria-label="Tu mano"]',
};
