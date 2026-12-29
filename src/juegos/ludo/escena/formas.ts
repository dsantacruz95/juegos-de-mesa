// Geometrías que comparten el tablero, las fichas y los objetos.
import {
  BufferGeometry, Color, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Path, Shape, type BufferAttribute,
} from 'three';

/** Un trazo SVG absoluto de 64 × 64 (M, L, C, Z) como figura centrada de lado 1, con y hacia arriba. */
export function figura(trazo: string, lado = 1): Shape {
  const forma = new Shape();
  const k = lado / 64;
  for (const [, orden, resto] of trazo.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (resto!.match(/-?[\d.]+/g) ?? []).map(Number);
    const p = n.map((v, i) => (i % 2 ? (32 - v) * k : (v - 32) * k));
    if (orden === 'M') forma.moveTo(p[0]!, p[1]!);
    const inicio = orden === 'M' ? 2 : 0;
    if (orden === 'C') for (let i = 0; i < p.length; i += 6) forma.bezierCurveTo(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, p[i + 4]!, p[i + 5]!);
    else if (orden !== 'Z') for (let i = inicio; i < p.length; i += 2) forma.lineTo(p[i]!, p[i + 1]!);
  }
  return forma;
}

function redondear<P extends Path>(p: P, m: number, r: number): P {
  p.moveTo(-m + r, -m).lineTo(m - r, -m).quadraticCurveTo(m, -m, m, -m + r);
  p.lineTo(m, m - r).quadraticCurveTo(m, m, m - r, m);
  p.lineTo(-m + r, m).quadraticCurveTo(-m, m, -m, m - r);
  p.lineTo(-m, -m + r).quadraticCurveTo(-m, -m, -m + r, -m);
  return p;
}
export const cuadrado = (lado: number, radio: number) => redondear(new Shape(), lado / 2, radio);
export const contorno = (lado: number, radio: number) => redondear(new Path(), lado / 2, radio);

/** Una pieza acostada sobre el tablero, con canto redondeado: `alto` de abajo (0) hasta su cara de arriba. */
export function bloque(forma: Shape, alto: number, canto = 0.05, curvas = 6): ExtrudeGeometry {
  const g = new ExtrudeGeometry(forma, {
    depth: Math.max(0.001, alto - canto), bevelEnabled: true, bevelSize: canto * 0.8, bevelThickness: canto, bevelOffset: -canto * 0.8, bevelSegments: 2, curveSegments: curvas,
  });
  g.rotateX(-Math.PI / 2);
  return g;
}

export interface Parte {
  g: BufferGeometry;
  color: number;
  m?: Matrix4;
}

/** Une piezas en una sola geometría con el color en los vértices: una llamada de dibujo. */
export function juntar(partes: readonly Parte[]): BufferGeometry {
  const pos: number[] = [];
  const normal: number[] = [];
  const colores: number[] = [];
  const c = new Color();
  for (const { g, color, m } of partes) {
    const suelta = g.index ? g.toNonIndexed() : g;
    if (m) suelta.applyMatrix4(m);
    pos.push(...(suelta.attributes.position as BufferAttribute).array);
    normal.push(...(suelta.attributes.normal as BufferAttribute).array);
    c.setHex(color);
    for (let i = 0; i < suelta.attributes.position!.count; i++) colores.push(c.r, c.g, c.b);
    suelta.dispose();
    g.dispose();
  }
  const unida = new BufferGeometry();
  unida.setAttribute('position', new Float32BufferAttribute(pos, 3));
  unida.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  unida.setAttribute('color', new Float32BufferAttribute(colores, 3));
  return unida;
}

export const mezclar = (a: number, b: number, p: number) => new Color(a).lerp(new Color(b), p).getHex();
