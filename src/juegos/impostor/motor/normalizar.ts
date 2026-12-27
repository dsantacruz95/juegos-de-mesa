// Para comparar nombres y palabras: sin mayúsculas ni tildes, pero la ñ sigue siendo ñ.
export const normalizar = (texto: string): string =>
  texto
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/(?<!n)\u0303|[\u0300-\u0302\u0304-\u036f]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
