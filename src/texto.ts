// Limpieza de texto ajeno (apodos, títulos y palabras). Sin dependencias.

const INVISIBLES = /[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\u115F\u1160\u3164\uFFA0\u034F\u180E\u2800]/gu;
/** El unificador (invisible) se conserva solo entre dos emojis: sin él la familia se desarma. */
const UNE_EMOJIS = /(?<=\p{Extended_Pictographic}[\p{M}\p{Emoji_Modifier}]?)\u200D(?=\p{Extended_Pictographic})/uy;
const esUnion = (texto: string, i: number) => {
  UNE_EMOJIS.lastIndex = i;
  return UNE_EMOJIS.test(texto);
};
const MARCAS_DE_SOBRA = /(\p{M}{2})\p{M}+/gu;

export function limpiarTexto(texto: string): string {
  return texto
    .normalize('NFKC')
    .replace(/\s+/g, ' ')
    .replace(INVISIBLES, (c, i: number, todo: string) => (esUnion(todo, i) ? c : ''))
    .replace(MARCAS_DE_SOBRA, '$1')
    .replace(/ +/g, ' ')
    .trim();
}

export function largo(texto: string): number {
  return [...texto].length;
}
