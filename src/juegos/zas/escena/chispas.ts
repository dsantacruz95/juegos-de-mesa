// Un solo grupo de partículas que se reutiliza: se apagan oscureciéndose, sin titilar.
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  PointsMaterial,
  type CanvasTexture,
  type Vector3,
} from 'three';

const TOTAL = 320;
const GRAVEDAD = 6;

export class Chispas {
  readonly puntos: Points;
  private readonly posiciones = new Float32Array(TOTAL * 3);
  private readonly colores = new Float32Array(TOTAL * 3);
  private readonly vivas: { v: [number, number, number]; color: Color; desde: number; dura: number }[] = [];
  private siguiente = 0;

  constructor(mapa: CanvasTexture) {
    const geometria = new BufferGeometry();
    geometria.setAttribute('position', new BufferAttribute(this.posiciones, 3));
    geometria.setAttribute('color', new BufferAttribute(this.colores, 3));
    this.puntos = new Points(
      geometria,
      new PointsMaterial({
        map: mapa,
        size: 0.34,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.puntos.frustumCulled = false;
  }

  soltar(origen: Vector3, cuantas: number, color: number, fuerza: number, dura: number, ahora: number): void {
    for (let i = 0; i < cuantas; i++) {
      const indice = this.siguiente++ % TOTAL;
      const angulo = Math.random() * 2 * Math.PI;
      const radio = (0.3 + Math.random() * 0.7) * fuerza;
      this.posiciones.set([origen.x, origen.y, origen.z], indice * 3);
      this.vivas[indice] = {
        v: [Math.cos(angulo) * radio, fuerza * (0.6 + Math.random()), Math.sin(angulo) * radio],
        color: new Color(color),
        desde: ahora,
        dura: dura * (0.6 + Math.random() * 0.4),
      };
    }
  }

  /** Devuelve cuántas siguen encendidas. `dt` en segundos. */
  mover(ahora: number, dt: number): number {
    let encendidas = 0;
    this.vivas.forEach((chispa, i) => {
      const resta = 1 - (ahora - chispa.desde) / chispa.dura;
      if (resta <= 0) return this.colores.fill(0, i * 3, i * 3 + 3);
      encendidas++;
      chispa.v[1] -= GRAVEDAD * dt;
      for (let eje = 0; eje < 3; eje++) this.posiciones[i * 3 + eje]! += chispa.v[eje]! * dt;
      this.colores.set([chispa.color.r * resta, chispa.color.g * resta, chispa.color.b * resta], i * 3);
    });
    const { attributes } = this.puntos.geometry;
    attributes.position!.needsUpdate = attributes.color!.needsUpdate = true;
    return encendidas;
  }

  apagar(): void {
    this.vivas.length = 0;
    this.colores.fill(0);
    this.puntos.geometry.attributes.color!.needsUpdate = true;
  }
}
