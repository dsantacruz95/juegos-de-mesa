// Las fichas: un muñequito cabezón con patas, bracitos y un gorro que lleva su símbolo.
import { CapsuleGeometry, LatheGeometry, Matrix4, SphereGeometry, TorusGeometry, Vector2, type BufferGeometry } from 'three';
import type { Color } from '../motor';
import { TONOS } from './colores';
import { bloque, figura, juntar, mezclar, type Parte } from './formas';

const CABEZA = { y: 0.68, ancho: 0.37, alto: 0.31, fondo: 0.34 };
/** Mira un poco hacia arriba, que es donde siempre está la cámara: así se le ve la sonrisa. */
export const MIRA = -0.34;
/** Centro de los ojos sobre la ficha: ahí se estiran al parpadear. */
export const OJOS = [0, CABEZA.y + 0.01 * Math.cos(MIRA) - 0.17 * Math.sin(MIRA), 0.17 * Math.cos(MIRA) + 0.01 * Math.sin(MIRA)] as const;
/** Pera: ancha abajo y con cuello, para que la cabeza se lea aparte. */
const PANZA = [
  [0, 0.09], [0.17, 0.1], [0.26, 0.15], [0.29, 0.22], [0.275, 0.3], [0.23, 0.38], [0.18, 0.45], [0, 0.5],
].map(([x, y]) => new Vector2(x!, y!));
/** Hasta dónde baja el gorro, en radianes desde la coronilla. */
const GORRO = 0.86;

const en = (x: number, y: number, z: number, giroX = 0, giroZ = 0) =>
  new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationZ(giroZ)).multiply(new Matrix4().makeRotationX(giroX));

/** Un lugar de la cara, medido desde el centro de la cabeza. */
const cara = (x: number, y: number, z: number, giroX: number) =>
  en(0, CABEZA.y, 0, MIRA).multiply(en(x, y, z, giroX));

export function cuerpoDe(color: Color, fina: boolean): BufferGeometry {
  const { solido, trazo } = TONOS[color];
  const vueltas = fina ? 22 : 14;
  const claro = mezclar(solido, 0xffffff, 0.86);
  const hondo = mezclar(solido, 0x1a0d33, 0.3);
  const borde = Array.from({ length: 8 }, (_, i) => {
    const giro = GORRO * (1 - i / 7);
    return new Vector2(Math.sin(giro) * (CABEZA.ancho + 0.03), Math.cos(giro) * (CABEZA.alto + 0.03) + 0.06 * Math.cos((giro / GORRO) * (Math.PI / 2)));
  });
  // El canto vuelve hacia la cabeza: el gorro tiene grosor.
  borde.unshift(new Vector2(borde[0]!.x - 0.05, borde[0]!.y - 0.03));
  const cabeza = new SphereGeometry(1, vueltas, fina ? 15 : 10);
  cabeza.scale(CABEZA.ancho, CABEZA.alto, CABEZA.fondo);
  const partes: Parte[] = [
    { g: new LatheGeometry(PANZA, vueltas), color: solido },
    { g: new SphereGeometry(0.17, 14, 10).scale(1, 1, 0.5), color: mezclar(solido, 0xffffff, 0.55), m: en(0, 0.25, 0.215, -0.12) },
    { g: cabeza, color: solido, m: en(0, CABEZA.y, 0) },
    // Echado hacia atrás para no taparle los ojos.
    { g: new LatheGeometry(borde, vueltas), color: claro, m: en(0, CABEZA.y, 0, -0.26) },
    { g: bloque(figura(trazo, 0.44), 0.12, 0.035, 4), color: solido, m: en(0, CABEZA.y, 0, 0.1).multiply(new Matrix4().makeTranslation(0, CABEZA.alto + 0.025, 0)) },
    // Pegada a la cara, que ahí ya mira hacia abajo.
    { g: new TorusGeometry(0.075, 0.02, 6, 12, Math.PI).rotateZ(Math.PI), color: 0x1a0d33, m: cara(0, -0.115, 0.318, 0.38) },
  ];
  for (const lado of [-1, 1]) {
    partes.push(
      { g: new SphereGeometry(0.05, 9, 7).scale(1, 0.75, 0.5), color: mezclar(solido, 0xffffff, 0.5), m: cara(lado * 0.235, -0.14, 0.222, 0.4) },
      { g: new SphereGeometry(0.13, 12, 9).scale(0.95, 0.68, 1.35), color: hondo, m: en(lado * 0.15, 0.085, 0.09) },
      { g: new CapsuleGeometry(0.065, 0.15, 4, 9), color: solido, m: en(lado * 0.315, 0.33, 0.05, -0.35, lado * 0.85) },
      { g: new SphereGeometry(0.082, 10, 8), color: claro, m: en(lado * 0.395, 0.265, 0.09) },
    );
  }
  return juntar(partes);
}

/** Los dos ojos, centrados en su propio origen. */
export function ojos(fina: boolean): BufferGeometry {
  const [ancho, alto] = fina ? [18, 12] : [10, 8];
  const partes: Parte[] = [];
  for (const lado of [-1, 1]) {
    partes.push({ g: new SphereGeometry(0.14, ancho, alto).scale(0.92, 1.1, 0.8), color: 0xffffff, m: new Matrix4().makeTranslation(lado * 0.14, 0, 0.09) });
    partes.push({ g: new SphereGeometry(0.074, ancho, alto).scale(1, 1.15, 0.7), color: 0x140a2e, m: new Matrix4().makeTranslation(lado * 0.122, 0.01, 0.17) });
    partes.push({ g: new SphereGeometry(0.028, 8, 6), color: 0xffffff, m: new Matrix4().makeTranslation(lado * 0.122 + 0.028, 0.05, 0.212) });
  }
  return juntar(partes);
}
