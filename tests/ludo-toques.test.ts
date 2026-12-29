// El reparto de los botones sobre las fichas y la física del dado, con casos al azar.
import { describe, expect, it } from 'vitest';
import { azarDe, rodar } from '../src/juegos/ludo/escena/fisica';
import { repartirToques, zonaTactil } from '../src/juegos/ludo/ui/toques';

describe('toques', () => {
  // Hasta 4 fichas, sueltas o en la misma casilla, en 320 px y desde los cuatro lados de la mesa.
  it('ninguna zona táctil baja de 44 px, pisa a otra ni se sale', () => {
    const azar = azarDe(5);
    for (let n = 0; n < 600; n++) {
      const x = 10 + azar() * 300;
      const y = 60 + azar() * 340;
      const paso = [0, 6, 21][Math.floor(azar() * 3)]!;
      const toques = [0, 1, 2, 3].slice(0, 2 + Math.floor(azar() * 3)).map((ficha) => ({
        ficha,
        x: Math.min(312, x + ficha * paso * (azar() < 0.5 ? 1 : 0)),
        y: y + ficha * paso * (azar() < 0.5 ? 1 : 0),
        ancho: 30 + Math.floor(azar() * 28),
      }));
      const estorbos = Array.from({ length: 90 }, () => ({ x: azar() * 320, y: 60 + azar() * 340, peso: 1 + Math.floor(azar() * 5) }));
      const lugares = repartirToques(toques, estorbos, { ancho: 320, alto: 568, pildora: 22, radio: 19, cuartos: n % 4 });
      expect(lugares).toHaveLength(toques.length);
      // De lado, el botón está girado: el ancho pasa a ser el alto.
      const medio = (a: { ancho: number }): [number, number] => (n % 2 ? [22, zonaTactil(a.ancho) / 2] : [zonaTactil(a.ancho) / 2, 22]);
      for (const [i, a] of lugares.entries()) {
        const [w, h] = medio(a);
        const caso = JSON.stringify({ toques, lugares });
        expect(Math.min(w, h), caso).toBeGreaterThanOrEqual(22);
        expect(a.bx - w >= 0 && a.bx + w <= 320 && a.by - h >= 0 && a.by + h <= 568, caso).toBe(true);
        for (const b of lugares.slice(i + 1)) {
          const [u, v] = medio(b);
          expect(Math.abs(a.bx - b.bx) >= w + u || Math.abs(a.by - b.by) >= h + v, caso).toBe(true);
        }
      }
    }
  }, 30_000);
});

describe('dado', () => {
  it('siempre termina en su sitio, apoyado, sin atravesar el piso y avisando los golpes', () => {
    for (let semilla = 1; semilla <= 150; semilla++) {
      const r = rodar(semilla, 1, 6);
      const fin = r.pos.at(-1)!;
      expect(Math.hypot(fin[0], fin[1] - 0.5, fin[2])).toBeLessThan(1e-6);
      expect(r.arriba).toBeGreaterThanOrEqual(0);
      expect(Math.min(...r.pos.map((p) => p[1]))).toBeGreaterThan(0);
      expect(r.golpes.length).toBeGreaterThan(0);
      expect(r.golpes.every((g) => g.p >= 0 && g.p <= 1)).toBe(true);
    }
  }, 30_000);

  it('con la misma semilla, el mismo tiro en todas las pantallas', () => {
    expect(rodar(77, 1, 6)).toEqual(rodar(77, 1, 6));
  });
});
