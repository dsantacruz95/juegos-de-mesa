// El rodar del dado: un cubo rígido que cae, choca con sus ocho esquinas y se frena. Sin Three.js ni estado.
// Todas las pantallas parten de la misma semilla. El número no sale de aquí: lo decide quien dirige y al
// final se gira el dibujo del cubo para que ese número sea el que queda arriba.
export type Vec = [number, number, number];
export type Cuat = [number, number, number, number];

export interface Rodada {
  /** Posición y giro de cada instante, con el lado del dado como unidad y el final en el origen. */
  pos: Vec[];
  giro: Cuat[];
  /** La cara del cubo (0 a 5: +x, -x, +y, -y, +z, -z) que queda arriba. */
  arriba: number;
  /** Instantes (0 a 1) en que golpea, con su fuerza: para el sonido. */
  golpes: { p: number; fuerza: number }[];
}

const PASO = 1 / 240;
const CADA = 2;
const GRAVEDAD = 46;
const REBOTE = 0.5;
const ROCE = 0.32;
/** 1 / inercia de un cubo de lado y masa 1. */
const INV_INERCIA = 6;
const TOPE = 480;

export function azarDe(semilla: number): () => number {
  let s = (semilla * 2_654_435_761) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

const cruz = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const punto = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sumar = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const girado = ([x, y, z, w]: Cuat, v: Vec): Vec => {
  const t = cruz([x, y, z], v).map((c) => c * 2) as Vec;
  return sumar(sumar(v, t, w), cruz([x, y, z], t));
};
const porGiro = (a: Cuat, b: Cuat): Cuat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const unitario = <V extends number[]>(v: V): V => {
  const largo = Math.hypot(...v) || 1;
  return v.map((c) => c / largo) as V;
};

const ESQUINAS: Vec[] = [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z): Vec => [x, y, z])));
const CARAS: Vec[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

/** Lo que falta enderezar al final sin que se note, en radianes. */
const DERECHO = 0.16;
const INTENTOS = 12;

/** `rumbo`: hacia dónde viaja, en radianes sobre la mesa; `lejos`: cuántos dados recorre. */
export function rodar(semilla: number, rumbo: number, lejos: number): Rodada {
  // Unas pocas tiradas acaban de canto o girando: se prueba otra hasta que una se apoye sola.
  let mejor: ReturnType<typeof tirar> | null = null;
  for (let i = 0; i < INTENTOS && !(mejor && mejor.torcido < DERECHO); i++) {
    const otra = tirar(semilla * INTENTOS + i, rumbo, lejos);
    if (!mejor || otra.torcido < mejor.torcido) mejor = otra;
  }
  return mejor!.rodada;
}

function tirar(semilla: number, rumbo: number, lejos: number): { rodada: Rodada; torcido: number } {
  const azar = azarDe(semilla);
  let pos: Vec = [0, 3.4 + azar() * 1.2, 0];
  let q = unitario<Cuat>([azar() - 0.5, azar() - 0.5, azar() - 0.5, azar() - 0.5]);
  let v: Vec = [lejos * 1.35, 1 + azar() * 2, (azar() - 0.5) * 3];
  // Gira hacia donde avanza, con algo de vuelta propia.
  let w: Vec = [(azar() - 0.5) * 12, (azar() - 0.5) * 10, -(9 + azar() * 7)];
  const camino: { pos: Vec; q: Cuat }[] = [];
  const choques: { i: number; fuerza: number }[] = [];
  let quieto = 0;

  for (let i = 0; i < TOPE && quieto < 14; i++) {
    v = [v[0], v[1] - GRAVEDAD * PASO, v[2]];
    pos = sumar(pos, v, PASO);
    q = unitario(sumarCuat(q, porGiro([w[0], w[1], w[2], 0], q), PASO / 2));
    let hondo = 0;
    for (const esquina of ESQUINAS) {
      const r = girado(q, esquina);
      const alto = pos[1] + r[1];
      if (alto >= 0) continue;
      hondo = Math.min(hondo, alto);
      const vc = sumar(v, cruz(w, r));
      if (vc[1] >= 0) continue;
      const rn = cruz(r, [0, 1, 0]);
      const rebota = vc[1] < -1.4 ? REBOTE : 0;
      const jn = (-(1 + rebota) * vc[1]) / (1 + INV_INERCIA * punto(rn, rn));
      if (vc[1] < -1.6) choques.push({ i, fuerza: Math.min(1, -vc[1] / 16) });
      const plano: Vec = [vc[0], 0, vc[2]];
      const lisa = Math.hypot(...plano);
      let impulso: Vec = [0, jn, 0];
      if (lisa > 1e-4) {
        const t: Vec = [plano[0] / lisa, 0, plano[2] / lisa];
        const rt = cruz(r, t);
        impulso = sumar(impulso, t, -Math.min(ROCE * jn, lisa / (1 + INV_INERCIA * punto(rt, rt))));
      }
      v = sumar(v, impulso);
      w = sumar(w, cruz(r, impulso), INV_INERCIA);
    }
    if (hondo < 0) {
      pos = [pos[0], pos[1] - hondo, pos[2]];
      v = [v[0] * 0.994, v[1], v[2] * 0.994];
      w = w.map((c) => c * 0.992) as Vec;
    }
    quieto = Math.hypot(...v) < 0.55 && Math.hypot(...w) < 0.9 ? quieto + 1 : 0;
    if (i % CADA === 0) camino.push({ pos, q });
  }

  // Queda plano: se endereza hacia la cara más alta en el último tramo.
  const final = camino.at(-1)!;
  let arriba = 0;
  CARAS.forEach((cara, i) => {
    if (girado(final.q, cara)[1] > girado(final.q, CARAS[arriba]!)[1]) arriba = i;
  });
  const n = girado(final.q, CARAS[arriba]!);
  const eje = cruz(n, [0, 1, 0]);
  const recto = porGiro(unitario<Cuat>([...eje, 1 + n[1]]), final.q);
  const desde = Math.floor(camino.length * 0.86);

  // El camino entero se gira y se corre para terminar en el origen viniendo del rumbo pedido.
  const ida = Math.atan2(final.pos[2], final.pos[0]);
  const vuelta = rumbo - ida;
  const [c, s] = [Math.cos(vuelta), Math.sin(vuelta)];
  const estira = lejos / Math.max(0.5, Math.hypot(final.pos[0], final.pos[2]));
  const sobreY: Cuat = [0, Math.sin(-vuelta / 2), 0, Math.cos(-vuelta / 2)];
  const previo = camino[desde]!.q;
  const torcido = 2 * Math.acos(Math.min(1, Math.abs(previo[0] * recto[0] + previo[1] * recto[1] + previo[2] * recto[2] + previo[3] * recto[3])));
  const rodada: Rodada = {
    pos: camino.map(({ pos: p }, i) => {
      const [x, z] = [(p[0] - final.pos[0]) * estira, (p[2] - final.pos[2]) * estira];
      const k = i < desde ? 0 : (i - desde) / (camino.length - 1 - desde);
      return [x * c - z * s, p[1] + (0.5 - p[1]) * k * k, x * s + z * c];
    }),
    giro: camino.map(({ q: g }, i) => {
      const k = i < desde ? 0 : (i - desde) / (camino.length - 1 - desde);
      return unitario(porGiro(sobreY, k ? mezclaDeGiros(g, recto, k * k * (3 - 2 * k)) : g));
    }),
    arriba,
    golpes: choques
      .filter((x, i) => i === 0 || x.i - choques[i - 1]!.i > 10)
      .map(({ i, fuerza }) => ({ p: i / CADA / camino.length, fuerza })),
  };
  return { rodada, torcido };
}

const sumarCuat = (a: Cuat, b: Cuat, k: number): Cuat => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] + b[3] * k];
function mezclaDeGiros(a: Cuat, b: Cuat, k: number): Cuat {
  const signo = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return unitario([0, 1, 2, 3].map((i) => a[i]! * (1 - k) + b[i]! * signo * k) as Cuat);
}
