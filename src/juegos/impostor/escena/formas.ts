// El antifaz: un solo contorno para el relieve 3D, el dibujo 2D y el emblema de la portada.
// Coordenadas: x de -1 a 1, y hacia arriba. Tramos cúbicos [c1, c2, fin] desde `inicio`.
export type Punto = [number, number];
export type Tramo = [Punto, Punto, Punto];
export interface Trazo {
  inicio: Punto;
  tramos: Tramo[];
}

const INICIO: Punto = [0, 0.2];
const MITAD: Tramo[] = [
  [[-0.2, 0.44], [-0.62, 0.3], [-1, 0.6]],
  [[-1.04, 0.12], [-0.92, -0.44], [-0.5, -0.46]],
  [[-0.24, -0.47], [-0.17, -0.2], [0, -0.13]],
];
// Ojo izquierdo, rasgado hacia arriba.
const OJO: Trazo = {
  inicio: [-0.76, 0.2],
  tramos: [
    [[-0.6, 0.24], [-0.3, 0.17], [-0.19, -0.05]],
    [[-0.36, -0.2], [-0.68, -0.14], [-0.76, 0.2]],
  ],
};
const espejo = ([x, y]: Punto): Punto => [-x, y];

/** La mitad derecha es la izquierda reflejada y recorrida al revés. */
function completo(): Tramo[] {
  const vuelta: Tramo[] = [];
  let desde = INICIO;
  for (const [a, b, c] of MITAD) {
    vuelta.unshift([espejo(b), espejo(a), espejo(desde)]);
    desde = c;
  }
  return [...MITAD, ...vuelta];
}

export const CONTORNO: Trazo = { inicio: INICIO, tramos: completo() };
export const OJOS: Trazo[] = [
  OJO,
  { inicio: espejo(OJO.inicio), tramos: OJO.tramos.map(([a, b, c]) => [espejo(a), espejo(b), espejo(c)]) },
];

/** El antifaz como trazo SVG: centro y medio ancho sobre la caja del dibujo. */
export function svg(r = 29, cx = 32, cy = 33): string {
  const p = ([a, b]: Punto) => `${+(cx + a * r).toFixed(1)} ${+(cy - b * r).toFixed(1)}`;
  return [CONTORNO, ...OJOS]
    .map(({ inicio, tramos }) => `M${p(inicio)}${tramos.map(([a, b, c]) => `C${p(a)} ${p(b)} ${p(c)}`).join('')}Z`)
    .join('');
}

export const ANTIFAZ_SVG = svg();
