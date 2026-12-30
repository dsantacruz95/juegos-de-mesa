// El giro de la ruleta: sin red, todas las pantallas dibujan lo mismo a partir de la casilla y la ronda.
import { describe, expect, it } from 'vitest';
import { anguloEn, casillaEn, finDe, PASO, REPOSO, RUEDA_MS, toques } from '../src/juegos/trivia/escena/giro';
import { GIRO_MS, RULETA } from '../src/juegos/trivia/motor';

const giros = RULETA.flatMap((_, casilla) => Array.from({ length: 40 }, (_, semilla) => ({ casilla, semilla: semilla * 7 + 101 })));

describe('el giro', () => {
  it('acaba en la casilla que dijo quien dirige, lejos de los bordes', () => {
    for (const giro of giros) {
      const fin = anguloEn(giro, RUEDA_MS);
      expect(casillaEn(fin)).toBe(giro.casilla);
      expect(fin).toBeCloseTo(finDe(giro), 9);
      for (const borde of [-0.15, 0.15]) expect(casillaEn(fin + borde * PASO)).toBe(giro.casilla);
    }
  });

  it('en descanso apunta a Viti, y para antes de que acabe la fase', () => {
    expect(RULETA[casillaEn(REPOSO)]).toBe('viti');
    expect(RUEDA_MS).toBeLessThan(GIRO_MS);
  });

  it('a la misma hora, el mismo ángulo; nunca vuelve atrás y se queda quieto al final', () => {
    for (const giro of giros) {
      let antes = anguloEn(giro, 0);
      const sentido = Math.sign(finDe(giro) - antes);
      for (let t = 0; t <= RUEDA_MS + 500; t += 50) {
        const angulo = anguloEn({ ...giro }, t);
        expect(angulo).toBe(anguloEn(giro, t));
        expect((angulo - antes) * sentido).toBeGreaterThanOrEqual(-1e-9);
        antes = angulo;
      }
      expect(antes).toBe(anguloEn(giro, RUEDA_MS));
    }
  });

  it('suena una vez por cada borde que pasa, cada vez más despacio', () => {
    for (const giro of giros) {
      const golpes = toques(giro);
      expect(golpes.length).toBeGreaterThan(RULETA.length * 2);
      const pausas = golpes.slice(1).map((t, i) => t - golpes[i]!);
      expect(Math.min(...pausas)).toBeGreaterThan(0);
      expect(pausas.at(-1)!).toBeGreaterThan(pausas[0]!);
      for (const t of golpes) expect(casillaEn(anguloEn(giro, t - 1))).not.toBe(casillaEn(anguloEn(giro, t + 1)));
      expect(golpes.at(-1)!).toBeLessThanOrEqual(RUEDA_MS);
    }
  });
});
