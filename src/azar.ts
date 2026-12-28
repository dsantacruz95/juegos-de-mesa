/** Azar para el uso real: número en [0, 1) con 53 bits. */
export function azarCripto(): number {
  const [alto, bajo] = crypto.getRandomValues(new Uint32Array(2));
  return ((alto! >>> 11) * 2 ** 32 + bajo!) / 2 ** 53;
}
