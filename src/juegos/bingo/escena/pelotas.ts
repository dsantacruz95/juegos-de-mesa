// La física del bombo, sin Three.js: pelotas dentro de una esfera de radio 1 que gira sobre el eje x.
import { BOLILLAS } from '../motor/constantes';

export const RADIO = 0.15;
const PARED = 1 - RADIO - 0.015;
const GRAVEDAD = 7;
const PASO = 1 / 90;

export class Pelotas {
  readonly pos = new Float32Array(BOLILLAS * 3);
  readonly vel = new Float32Array(BOLILLAS * 3);
  /** Giro de cada una, como cuaternión. */
  readonly giro = new Float32Array(BOLILLAS * 4);
  /** Índices (número menos uno) de las que siguen dentro. */
  dentro: number[] = [];
  private sobra = 0;

  constructor(private readonly azar: () => number = Math.random) {
    for (let i = 0; i < BOLILLAS; i++) {
      // Repartidas en capas desde abajo.
      const a = i * 2.4;
      const r = 0.62 * Math.sqrt((i % 19) / 19);
      this.pos.set([Math.cos(a) * r, -0.62 + Math.floor(i / 19) * 0.27, Math.sin(a) * r], i * 3);
      const q = [azar() - 0.5, azar() - 0.5, azar() - 0.5, azar() - 0.5];
      const largo = Math.hypot(...q);
      this.giro.set(q.map((x) => x / largo), i * 4);
    }
  }

  /** `omega`: radianes por segundo del bombo. `soplo`: empuje hacia arriba al mezclar. */
  avanzar(dt: number, omega: number, soplo: number): void {
    this.sobra = Math.min(0.1, this.sobra + dt);
    while (this.sobra >= PASO) {
      this.sobra -= PASO;
      this.paso(omega, soplo);
    }
  }

  private paso(omega: number, soplo: number): void {
    const { pos, vel, dentro, azar } = this;
    for (const i of dentro) {
      const k = i * 3;
      const centro = Math.max(0, 1 - 2.2 * Math.hypot(pos[k]!, pos[k + 2]!));
      // El soplo levanta por el centro y deja caer por los lados.
      vel[k + 1]! += (soplo * centro * (pos[k + 1]! < 0.3 ? 1 : 0) - GRAVEDAD) * PASO;
      if (soplo) {
        vel[k]! += (azar() - 0.5) * soplo * 1.2 * PASO;
        vel[k + 2]! += (azar() - 0.5) * soplo * 1.2 * PASO;
      }
      for (let e = 0; e < 3; e++) pos[k + e]! += vel[k + e]! * PASO;
    }
    // Choques entre ellas: con 75 son 2.775 pares.
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      for (let a = 0; a < dentro.length; a++) for (let b = a + 1; b < dentro.length; b++) this.chocar(dentro[a]! * 3, dentro[b]! * 3);
    }
    for (const i of dentro) {
      const k = i * 3;
      const d = Math.hypot(pos[k]!, pos[k + 1]!, pos[k + 2]!);
      if (d > PARED) {
        const n = [pos[k]! / d, pos[k + 1]! / d, pos[k + 2]! / d] as const;
        const vn = Math.max(0, vel[k]! * n[0] + vel[k + 1]! * n[1] + vel[k + 2]! * n[2]);
        // La pared devuelve y arrastra.
        const pared = [0, -omega * n[2], omega * n[1]] as const;
        for (let e = 0; e < 3; e++) {
          pos[k + e] = n[e]! * PARED;
          vel[k + e]! -= 1.4 * vn * n[e]!;
          vel[k + e]! += (pared[e]! - vel[k + e]!) * 9 * PASO;
        }
      }
      for (let e = 0; e < 3; e++) vel[k + e]! *= 0.9985;
      this.rodar(i);
    }
  }

  private chocar(i: number, j: number): void {
    const { pos, vel } = this;
    const dx = pos[j]! - pos[i]!;
    const dy = pos[j + 1]! - pos[i + 1]!;
    const dz = pos[j + 2]! - pos[i + 2]!;
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= 4 * RADIO * RADIO || d2 === 0) return;
    const d = Math.sqrt(d2);
    const n = [dx / d, dy / d, dz / d] as const;
    const medio = (2 * RADIO - d) / 2;
    let vn = 0;
    for (let e = 0; e < 3; e++) {
      pos[i + e]! -= n[e]! * medio;
      pos[j + e]! += n[e]! * medio;
      vn += (vel[j + e]! - vel[i + e]!) * n[e]!;
    }
    if (vn >= 0) return;
    for (let e = 0; e < 3; e++) {
      vel[i + e]! += 0.675 * vn * n[e]!;
      vel[j + e]! -= 0.675 * vn * n[e]!;
    }
  }

  /** Rueda según hacia dónde va. */
  private rodar(i: number): void {
    const { vel, giro } = this;
    const g = i * 4;
    const m = PASO / 2 / RADIO;
    const wx = vel[i * 3 + 2]! * m;
    const wz = -vel[i * 3]! * m;
    const [x, y, z, w] = [giro[g]!, giro[g + 1]!, giro[g + 2]!, giro[g + 3]!];
    const nuevo = [x + wx * w - wz * y, y + wz * x - wx * z, z + wz * w + wx * y, w - wx * x - wz * z];
    const largo = Math.hypot(...nuevo);
    for (let e = 0; e < 4; e++) giro[g + e] = nuevo[e]! / largo;
  }

  /** Deja caer todo sin mostrarlo: al armar el bombo y sin movimiento. */
  asentar(): void {
    for (let i = 0; i < 15; i++) this.avanzar(0.1, 0, 0);
    this.vel.fill(0);
  }

  /** Si casi nada se mueve, no hace falta seguir dibujando. */
  quietas(): boolean {
    return this.dentro.every((i) => Math.hypot(this.vel[i * 3]!, this.vel[i * 3 + 1]!, this.vel[i * 3 + 2]!) < 0.08);
  }
}
