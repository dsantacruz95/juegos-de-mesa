export const LETRAS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J',
  'L', 'M', 'N', 'O', 'P', 'R', 'S', 'T', 'U', 'V',
] as const;

export type Letra = (typeof LETRAS)[number];

export function esLetra(valor: string): valor is Letra {
  return (LETRAS as readonly string[]).includes(valor);
}

/** Quita tildes y diéresis. La Ñ se conserva: no es una N. */
function sinTildes(texto: string): string {
  return texto
    .normalize('NFC')
    .split(/([ñÑ])/)
    .map((parte) => (/^[ñÑ]$/.test(parte) ? parte : parte.normalize('NFD').replace(/\p{M}/gu, '')))
    .join('');
}

/** Letra del disco con la que empieza la palabra, o null si queda fuera. */
export function letraInicial(palabra: string): Letra | null {
  const primera = sinTildes(palabra.trim()).charAt(0).toUpperCase();
  return esLetra(primera) ? primera : null;
}

/** Forma comparable de una palabra: solo letras y números, sin mayúsculas ni tildes. */
export function claveDePalabra(palabra: string): string {
  return sinTildes(palabra).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}
