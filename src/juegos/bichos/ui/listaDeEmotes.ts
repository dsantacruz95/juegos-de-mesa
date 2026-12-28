// La lista fija de emotes. Por la red viaja el número, así que el orden no cambia: primero las caras y luego las frases.
// El dibujo de cada cara es el símbolo `bx-emote-<dibujo>`.

export const CARAS = [
  { dibujo: 'viti-rie', nombre: 'Viti se ríe', gesto: 'rie' },
  { dibujo: 'viti-llora', nombre: 'Viti llora', gesto: 'llora' },
  { dibujo: 'viti-asombro', nombre: 'Viti asombrado', gesto: 'salta' },
  { dibujo: 'viti-guino', nombre: 'Viti guiña un ojo', gesto: 'ladea' },
  { dibujo: 'corazon-enamorado', nombre: 'Corazón enamorado', gesto: 'late' },
  { dibujo: 'cerebro-piensa', nombre: 'Cerebro pensando', gesto: 'ladea' },
  { dibujo: 'bicho-burla', nombre: 'Bicho burlón', gesto: 'rie' },
  { dibujo: 'estomago-asco', nombre: 'Estómago con asco', gesto: 'tiembla' },
  { dibujo: 'hueso-dormido', nombre: 'Hueso dormido', gesto: 'late' },
  { dibujo: 'bicho-furioso', nombre: 'Bicho furioso', gesto: 'tiembla' },
] as const;

export const FRASES = [
  '¡Uff, por poco!',
  '¡Casi!',
  'Mira este, ah',
  '¡Asu!',
  '¡Ya fuiste!',
  '¡Bien jugado!',
  '¡Apúrate pe!',
  'No seas malo',
  '¿En serio?',
  'Te estoy viendo',
  '¡Suerte pe!',
  '¡Revancha!',
] as const;

const CLAVE = 'bichos-sin-emotes';

export function emotesSilenciados(): boolean {
  try {
    return localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

export function silenciarEmotes(valor: boolean): void {
  try {
    localStorage.setItem(CLAVE, valor ? '1' : '0');
  } catch {
    // Sin almacenamiento, se recuerda solo mientras dure la página.
  }
}
