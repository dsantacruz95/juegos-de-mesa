/** Dónde termina el bloque del secreto, sobre el alto de la carta. */
export const FIN_TEXTO = 0.47;
/** De la mitad de la yema a su punta, con margen. */
const DEDO = 40;

/** Cuánto sube la carta para que el dedo no tape el texto, sin salirse de la pantalla. */
export function alzaPara(dedoY: number, carta: { top: number; height: number }): number {
  const falta = carta.top + carta.height * FIN_TEXTO + DEDO - dedoY;
  return Math.min(Math.max(0, falta), Math.max(0, carta.top - 8));
}
