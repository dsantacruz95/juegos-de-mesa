// Ráfagas de chispas y anillos. Cada una es función de su edad: no guardan estado entre cuadros.
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry, Vector3, type Texture,
} from 'three';
import { azarDe } from './fisica';

const POR_RAFAGA = 44;
export const RAFAGA_MS = 900;

export interface Rafaga {
  /** Milisegundos desde que estalló. */
  edad: number;
  en: Vector3;
  colores: readonly number[];
  semilla: number;
  /** Alcance, en casillas. */
  fuerza: number;
}

export class Chispas {
  readonly grupo = new Group();
  private readonly puntos: Points<BufferGeometry, PointsMaterial>;
  private readonly anillos: Mesh<RingGeometry, MeshBasicMaterial>[];

  constructor(halo: Texture, private readonly tope = 3) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(tope * POR_RAFAGA * 3), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(tope * POR_RAFAGA * 3), 3));
    this.puntos = new Points(g, new PointsMaterial({ map: halo, size: 0.62, vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
    this.puntos.frustumCulled = false;
    const aro = new RingGeometry(0.86, 1, 48);
    aro.rotateX(-Math.PI / 2);
    this.anillos = Array.from({ length: tope }, () => new Mesh(aro, new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false })));
    this.grupo.add(this.puntos, ...this.anillos);
  }

  /** Devuelve si falta seguir dibujando. */
  pintar(rafagas: readonly Rafaga[]): boolean {
    const vivas = rafagas.filter((r) => r.edad >= 0 && r.edad < RAFAGA_MS).slice(0, this.tope);
    const pos = this.puntos.geometry.attributes.position as BufferAttribute;
    const col = this.puntos.geometry.attributes.color as BufferAttribute;
    const c = new Color();
    vivas.forEach((r, k) => {
      const azar = azarDe(r.semilla);
      const s = r.edad / 1000;
      const queda = 1 - r.edad / RAFAGA_MS;
      for (let i = 0; i < POR_RAFAGA; i++) {
        const giro = azar() * Math.PI * 2;
        const sale = r.fuerza * (0.35 + azar() * 0.65);
        const lejos = (sale * (1 - Math.exp(-4.5 * s))) / 1;
        const sube = 7.5 * (0.3 + azar() * 0.7);
        const n = k * POR_RAFAGA + i;
        pos.setXYZ(n, r.en.x + Math.cos(giro) * lejos, Math.max(0.1, r.en.y + sube * s - 11 * s * s), r.en.z + Math.sin(giro) * lejos);
        c.set(r.colores[i % r.colores.length]!).multiplyScalar(1.5 * queda * queda * (0.4 + azar() * 0.6));
        col.setXYZ(n, c.r, c.g, c.b);
      }
      const anillo = this.anillos[k]!;
      const p = Math.min(1, r.edad / 520);
      anillo.visible = p < 1;
      anillo.position.copy(r.en).setY(0.24);
      anillo.scale.setScalar(0.3 + r.fuerza * 0.85 * (1 - (1 - p) ** 3));
      anillo.material.color.set(r.colores[0]!);
      anillo.material.opacity = 0.9 * (1 - p);
    });
    this.anillos.forEach((a, k) => (a.visible &&= k < vivas.length));
    this.puntos.geometry.setDrawRange(0, vivas.length * POR_RAFAGA);
    this.puntos.visible = vivas.length > 0;
    pos.needsUpdate = col.needsUpdate = true;
    return vivas.length > 0;
  }
}
