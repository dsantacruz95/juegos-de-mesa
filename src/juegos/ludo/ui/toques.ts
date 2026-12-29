// Dónde va el botón de cada ficha que se puede mover. Una casilla mide unos 22 px en un celular y el dedo pide
// 44: el botón es una píldora pequeña con la zona táctil completa, puesta donde tape menos tablero.
export interface Toque {
  ficha: number;
  /** La ficha en pantalla. */
  x: number;
  y: number;
  /** Lo que mide su píldora: depende del texto. */
  ancho: number;
}
export interface Lugar extends Toque {
  /** El centro del botón. */
  bx: number;
  by: number;
}
/** Algo que conviene dejar a la vista: una casilla, una ficha o un destino. */
export interface Estorbo {
  x: number;
  y: number;
  peso: number;
}

export interface Limites {
  ancho: number;
  alto: number;
  /** El alto de la píldora. */
  pildora: number;
  /** Lo que ocupa la ficha alrededor de su centro. */
  radio: number;
  /** Cuartos de vuelta de quien elige: 0 abajo, 1 a la izquierda, 2 enfrente y 3 a la derecha. */
  cuartos?: number;
}

/** La zona táctil nunca baja de esto, aunque la píldora se vea menor. */
export const TACTIL = 44;
const AIRE = 2;
const MARGEN = 2;
/** Tapar así de cerca del centro ya cuenta. */
const ROCE = 7;
/** Un tallo que cruza otra ficha parece señalarla. */
const CRUZA = 3;

export const zonaTactil = (pildora: number) => Math.max(TACTIL, pildora);

/** `cuartos`: lo mismo visto desde el lado de quien elige; su «arriba» es arriba. */
export function repartirToques(toques: readonly Toque[], estorbos: readonly Estorbo[], { cuartos = 0, ...l }: Limites): Lugar[] {
  const [w, h] = [l.ancho, l.alto];
  const ida = (x: number, y: number) => (cuartos === 1 ? [y, w - x] : cuartos === 2 ? [w - x, h - y] : cuartos === 3 ? [h - y, x] : [x, y]) as [number, number];
  const vuelta = (x: number, y: number) => (cuartos === 1 ? [w - y, x] : cuartos === 2 ? [w - x, h - y] : cuartos === 3 ? [y, h - x] : [x, y]) as [number, number];
  const visto = <T extends { x: number; y: number }>(p: T): T => {
    const [x, y] = ida(p.x, p.y);
    return { ...p, x, y };
  };
  const [ancho, alto] = cuartos % 2 ? [h, w] : [w, h];
  const puestos = repartir(toques.map(visto), estorbos.map(visto), { ...l, ancho, alto });
  return toques.map((t, i) => {
    const [bx, by] = vuelta(...puestos[i]!);
    return { ...t, bx, by };
  });
}

interface Opcion {
  en: [number, number];
  costo: number;
}

function repartir(toques: readonly Toque[], estorbos: readonly Estorbo[], l: Omit<Limites, 'cuartos'>): [number, number][] {
  const opciones = toques.map((t) => opcionesDe(t, toques, estorbos, l));
  // Son cuatro botones como mucho: se busca el mejor reparto entero, descartando lo que ya sale más caro.
  let mejor: { costo: number; lugares: [number, number][] } | null = null;
  const probar = (lugares: [number, number][], costo: number) => {
    const i = lugares.length;
    if (i === toques.length) {
      mejor = { costo, lugares };
      return;
    }
    const mio = zonaTactil(toques[i]!.ancho);
    for (const o of opciones[i]!) {
      if (mejor && costo + o.costo >= mejor.costo) return;
      const pisa = lugares.some(([x, y], j) => Math.abs(x - o.en[0]) < (mio + zonaTactil(toques[j]!.ancho)) / 2 + AIRE && Math.abs(y - o.en[1]) < TACTIL + AIRE);
      if (!pisa) probar([...lugares, o.en], costo + o.costo);
    }
  };
  probar([], 0);
  return (mejor as { lugares: [number, number][] } | null)?.lugares ?? toques.map((_, i) => opciones[i]![0]!.en);
}

/** De un punto al tramo que va de la ficha a su píldora. */
function alTallo(e: Estorbo, t: Toque, [bx, by]: [number, number]): number {
  const [dx, dy] = [bx - t.x, by - t.y];
  const p = Math.max(0, Math.min(1, ((e.x - t.x) * dx + (e.y - t.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(e.x - t.x - dx * p, e.y - t.y - dy * p);
}

/** Alrededor de la ficha, cada vez más lejos; primero lo que menos tapa. */
function opcionesDe(t: Toque, toques: readonly Toque[], estorbos: readonly Estorbo[], l: Omit<Limites, 'cuartos'>): Opcion[] {
  const [mx, my] = [t.ancho / 2 + l.radio, l.pildora / 2 + l.radio];
  const [bx, by] = [zonaTactil(t.ancho) / 2 + MARGEN, TACTIL / 2 + MARGEN];
  const salen: Opcion[] = [];
  for (const lejos of [0, 16, 32, 54, 80]) {
    for (const [dx, dy, manias] of [[0, -1, 0], [-0.7, -1, 0.2], [0.7, -1, 0.2], [-1, 0, 0.6], [1, 0, 0.6], [-0.7, 1, 1.1], [0.7, 1, 1.1], [0, 1, 0.9]] as const) {
      const x = Math.max(bx, Math.min(t.x + dx * (mx + lejos), l.ancho - bx));
      const y = Math.max(by, Math.min(t.y + dy * (my + lejos), l.alto - by));
      let costo = manias + lejos * 0.045;
      for (const e of [...estorbos, { x: t.x, y: t.y, peso: 12 }]) {
        if (Math.abs(e.x - x) < t.ancho / 2 + ROCE && Math.abs(e.y - y) < l.pildora / 2 + ROCE) costo += e.peso;
      }
      for (const e of estorbos) {
        if (e.peso >= CRUZA && Math.hypot(e.x - t.x, e.y - t.y) > 4 && alTallo(e, t, [x, y]) < l.radio * 0.7) costo += CRUZA;
      }
      // Tocar otra ficha no puede mover esta.
      for (const o of toques) if (o !== t && Math.abs(o.x - x) < zonaTactil(t.ancho) / 2 && Math.abs(o.y - y) < TACTIL / 2) costo += 9;
      salen.push({ en: [x, y], costo });
    }
  }
  return salen.sort((a, b) => a.costo - b.costo);
}
