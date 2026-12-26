// Sin 0, O, 1 ni I, que se confunden al dictarlos.
export const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const LARGO_CODIGO = 6;

export function generarCodigo(): string {
  // 256 es múltiplo de 32: el módulo no sesga.
  const bytes = crypto.getRandomValues(new Uint8Array(LARGO_CODIGO));
  return [...bytes].map((b) => ALFABETO[b % ALFABETO.length]).join('');
}

export function normalizarCodigo(texto: string): string | null {
  const codigo = texto.trim().toUpperCase();
  return codigo.length === LARGO_CODIGO && [...codigo].every((c) => ALFABETO.includes(c)) ? codigo : null;
}

export function aleatorioHex(bytes: number): string {
  return [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
