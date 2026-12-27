// La clave de la sala viaja y se guarda como huella, para que no quede escrita en la base. No es un secreto
// fuerte: una clave corta se adivina probando. SHA-256 propio porque `crypto.subtle` es asíncrono y solo
// existe en páginas seguras.
const primos: number[] = [];
for (let n = 2; primos.length < 64; n++) if (primos.every((p) => n % p)) primos.push(n);
/** La parte decimal de una raíz, como entero de 32 bits. */
const fraccion = (x: number) => ((x % 1) * 2 ** 32) | 0;
const K = primos.map((p) => fraccion(Math.cbrt(p)));
const INICIAL = primos.slice(0, 8).map((p) => fraccion(Math.sqrt(p)));
const girar = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  const bloques = new Int32Array((((bytes.length + 8) >> 6) + 1) * 16);
  bytes.forEach((b, i) => (bloques[i >> 2]! |= b << (24 - (i % 4) * 8)));
  bloques[bytes.length >> 2]! |= 0x80 << (24 - (bytes.length % 4) * 8);
  bloques[bloques.length - 1] = bytes.length * 8;
  const h = [...INICIAL];
  const w = new Int32Array(64);
  for (let inicio = 0; inicio < bloques.length; inicio += 16) {
    let [a, b, c, d, e, f, g, j] = h as [number, number, number, number, number, number, number, number];
    for (let i = 0; i < 64; i++) {
      if (i < 16) w[i] = bloques[inicio + i]!;
      else {
        const x = w[i - 15]!;
        const y = w[i - 2]!;
        w[i] = w[i - 16]! + (girar(x, 7) ^ girar(x, 18) ^ (x >>> 3)) + w[i - 7]! + (girar(y, 17) ^ girar(y, 19) ^ (y >>> 10));
      }
      const uno = (j + (girar(e, 6) ^ girar(e, 11) ^ girar(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) | 0;
      const dos = ((girar(a, 2) ^ girar(a, 13) ^ girar(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      [a, b, c, d, e, f, g, j] = [(uno + dos) | 0, a, b, c, (d + uno) | 0, e, f, g];
    }
    [a, b, c, d, e, f, g, j].forEach((x, i) => (h[i] = (h[i]! + x) | 0));
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

export const huellaDeClave = (codigo: string, clave: string) => sha256(`${codigo}:${clave}`);
