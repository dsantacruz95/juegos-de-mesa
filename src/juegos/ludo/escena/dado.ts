// El dado: cubo de cantos redondos con los puntos hundidos pintados. Las caras opuestas suman 7.
import { BoxGeometry, Euler, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Texture } from 'three';
import { lienzo } from '../../../escena/recursos';
import type { Numero } from '../motor';
import type { Rodada } from './fisica';

/** El número de cada cara del cubo: +x, -x, +y, -y, +z, -z. */
const NUMEROS = [3, 4, 1, 6, 2, 5] as const;
const PUNTOS: Record<Numero, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
const CELDA = 256;

const texturaDado = () =>
  lienzo(
    CELDA * 3,
    (c) =>
      NUMEROS.forEach((n, i) => {
        const [x0, y0] = [(i % 3) * CELDA, Math.floor(i / 3) * CELDA];
        const fondo = c.createRadialGradient(x0 + 100, y0 + 90, 20, x0 + 128, y0 + 128, 190);
        fondo.addColorStop(0, '#ffffff');
        fondo.addColorStop(1, '#e8e4fb');
        c.fillStyle = fondo;
        c.fillRect(x0, y0, CELDA, CELDA);
        const radio = n === 1 ? 38 : 27;
        for (const [px, py] of PUNTOS[n as Numero]) {
          const [x, y] = [x0 + 128 + px * 62, y0 + 128 + py * 62];
          const hoyo = c.createRadialGradient(x - radio * 0.25, y - radio * 0.3, 2, x, y, radio);
          hoyo.addColorStop(0, '#12082e');
          hoyo.addColorStop(0.78, n === 1 ? '#c01c8f' : '#36208f');
          hoyo.addColorStop(1, '#f7f4ff');
          c.fillStyle = hoyo;
          c.beginPath();
          c.arc(x, y, radio, 0, Math.PI * 2);
          c.fill();
        }
      }),
    CELDA * 2,
  );

export function crearDado(): { malla: Mesh; textura: Texture } {
  const g = new BoxGeometry(1, 1, 1, 8, 8, 8);
  const p = new Vector3();
  const centro = new Vector3();
  const [pos, normal, uv] = [g.attributes.position!, g.attributes.normal!, g.attributes.uv!];
  const [mitad, radio] = [0.5, 0.17];
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos as never, i);
    centro.copy(p).clampScalar(-mitad + radio, mitad - radio);
    p.sub(centro).normalize();
    normal.setXYZ(i, p.x, p.y, p.z);
    p.multiplyScalar(radio).add(centro);
    pos.setXYZ(i, p.x, p.y, p.z);
    const cara = Math.floor(i / (pos.count / 6));
    uv.setXY(i, ((cara % 3) + uv.getX(i)) / 3, (1 - Math.floor(cara / 3) + uv.getY(i)) / 2);
  }
  g.clearGroups();
  const textura = texturaDado();
  const malla = new Mesh(g, new MeshStandardMaterial({ map: textura, roughness: 0.2, metalness: 0, emissive: 0xffffff, emissiveMap: textura, emissiveIntensity: 0.22 }));
  malla.castShadow = true;
  return { malla, textura };
}

const NORMALES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => new Vector3(x, y, z));

/** El giro del dibujo que pone `n` en la cara que quedó arriba. */
export const giroDeCara = (n: Numero, arriba: number) =>
  new Quaternion().setFromUnitVectors(NORMALES[NUMEROS.indexOf(n)]!, NORMALES[arriba]!);

const a = new Quaternion();
const b = new Quaternion();
/** Pone el dado en el instante `p` de la rodada, en unidades de su lado. */
export function colocarDado(malla: Mesh, rodada: Rodada, cara: Quaternion, p: number, posicion: Vector3): void {
  const u = p * (rodada.pos.length - 1);
  const i = Math.min(rodada.pos.length - 2, Math.floor(u));
  const k = u - i;
  posicion.fromArray(rodada.pos[i]!).lerp(new Vector3().fromArray(rodada.pos[i + 1]!), k);
  a.fromArray(rodada.giro[i]!);
  b.fromArray(rodada.giro[i + 1]!);
  malla.quaternion.copy(a.slerp(b, k)).multiply(cara);
}

/** Parado sobre una punta y dando vueltas: invita a tocarlo. */
export const invita = (t: number) => new Euler(0.62, t / 620, 0.62);
