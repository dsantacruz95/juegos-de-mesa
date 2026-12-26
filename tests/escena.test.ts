import { describe, expect, it } from 'vitest';
import { avance, DURACION, ENTRE_DESTELLOS_MS, latido, pulso } from '../src/juegos/zas/escena/curvas';
import { repartir } from '../src/juegos/zas/escena/reparto';

/** Cuántas veces sube una serie después de haber bajado, más una. */
const subidas = (valores: number[]) =>
  valores.filter((v, i) => i > 0 && v > valores[i - 1]! + 1e-9 && (i === 1 || valores[i - 1]! <= valores[i - 2]! + 1e-9))
    .length;

describe('reparto de las fichas', () => {
  it('deja la misma distancia entre vecinas, también en los lados', () => {
    for (const [a, b] of [
      [137, 96],
      [3.45, 3.05],
    ] as const) {
      const puntos = repartir(20, a, b);
      const distancias = puntos.map((p, i) => Math.hypot(p.x - puntos[(i + 1) % 20]!.x, p.y - puntos[(i + 1) % 20]!.y));
      // Igual arco; la cuerda se acorta un poco donde la curva es más cerrada.
      expect(Math.max(...distancias) / Math.min(...distancias)).toBeLessThan(1.1);
    }
  });

  it('en el disco 2D las fichas no se enciman', () => {
    const puntos = repartir(20, 137, 96);
    for (const [i, p] of puntos.entries()) {
      for (const q of puntos.slice(i + 1)) {
        // Cada ficha es una elipse de 31 × 26.
        expect(Math.hypot((p.x - q.x) / 31, (p.y - q.y) / 26)).toBeGreaterThan(1);
      }
    }
  });
});

describe('tiempos de las animaciones', () => {
  it('duran lo que fija el diseño', () => {
    expect(DURACION).toMatchObject({ apagar: 400, devolver: 300, eliminar: 700, ganar: 1500, fundido: 150 });
    expect(avance(50, 0, 100)).toBe(0.5);
    expect(avance(500, 0, 100)).toBe(1);
  });

  it('ninguna luz sube más de una vez por segundo', () => {
    expect(ENTRE_DESTELLOS_MS).toBeGreaterThanOrEqual(1000);
    expect(subidas(Array.from({ length: 101 }, (_, i) => pulso(i / 100)))).toBe(1);
    // Tres segundos de latido: tres subidas.
    expect(subidas(Array.from({ length: 300 }, (_, i) => latido(i * 10)))).toBe(3);
  });
});
