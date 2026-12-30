// Los números del panel, a partir de fichas hechas a mano.
import { describe, expect, it } from 'vitest';
import { EN_CURSO_MS, escala, gustosDe, inicioDe, picoDe, porHoras, porJuego, porTramos, resumir, resumirAhora } from '../src/panel/calculo';
import type { Partida } from '../src/panel/lector';
import { deBloque, deTramo, entreFechas, numero } from '../src/panel/textos';

/** Una hora de Perú, en diciembre de 2026. */
const peru = (dia: number, hora: number, minuto = 0) => Date.UTC(2026, 11, dia, hora + 5, minuto);
const AHORA = peru(30, 21);
const jugada = (i: number, minutos?: number, extra: Partial<Partida> = {}): Partida => ({ j: 'zas', n: 3, i, ...(minutos && { f: i + minutos * 60_000 }), ...extra });

describe('días de Perú', () => {
  it('el periodo incluye hoy y empieza a medianoche de Perú, no de UTC', () => {
    expect(inicioDe(1, AHORA)).toBe(peru(30, 0));
    expect(inicioDe(7, AHORA)).toBe(peru(24, 0));
    // A las 9 p. m. de Perú en UTC ya es el día siguiente.
    expect(new Date(AHORA).getUTCDate()).toBe(31);
  });

  it('cada partida cae en su día, hasta el último minuto', () => {
    const tramos = porTramos([jugada(peru(24, 0)), jugada(peru(29, 23, 59)), jugada(peru(30, 0)), jugada(peru(30, 20)), jugada(peru(23, 23, 59))], 7, AHORA);
    expect(tramos.map((t) => t.total)).toEqual([1, 0, 0, 0, 0, 1, 2]);
  });

  it('90 días van por semana, sin perder ninguno', () => {
    const cadaDia = Array.from({ length: 90 }, (_, k) => jugada(AHORA - k * 86_400_000));
    const tramos = porTramos(cadaDia, 90, AHORA);
    expect(tramos).toHaveLength(13);
    expect(tramos.map((t) => t.total)).toEqual([6, ...Array(12).fill(7)]);
    expect(tramos[0]!.desde).toBe(inicioDe(90, AHORA));
    tramos.slice(1).forEach((t, k) => expect(t.desde).toBe(tramos[k]!.hasta + 1));
  });

  it('la hora pico es la de Perú', () => {
    // El 26 de diciembre de 2026 es sábado.
    const calor = porHoras([jugada(peru(26, 20, 30)), jugada(peru(26, 21, 59)), jugada(peru(28, 0))]);
    expect(calor[5]![10]).toBe(2);
    expect(calor[0]![0]).toBe(1);
    expect(picoDe(calor)).toEqual({ dia: 5, bloque: 10, total: 2 });
    expect(picoDe(porHoras([]))).toBeNull();
    expect([0, 5, 6, 10, 11].map(deBloque)).toEqual(['de 12 a 2 a. m.', 'de 10 a. m. a mediodía', 'de 12 a 2 p. m.', 'de 8 a 10 p. m.', 'de 10 p. m. a medianoche']);
  });
});

describe('resumen', () => {
  it('«se terminan» deja fuera las que siguen en curso', () => {
    const vieja = AHORA - EN_CURSO_MS - 1;
    const r = resumir([jugada(peru(29, 20), 10), jugada(peru(29, 21), 20), jugada(peru(29, 22), 90), jugada(vieja), jugada(AHORA - 60_000)], AHORA);
    expect(r).toEqual({ total: 5, porDia: 2.5, minutos: 20, terminan: 75 });
  });

  it('sin datos no inventa ceros', () => {
    expect(resumir([], AHORA)).toEqual({ total: 0, porDia: 0, minutos: null, terminan: null });
    expect(resumir([jugada(AHORA - 60_000)], AHORA)).toMatchObject({ minutos: null, terminan: null });
  });

  it('el promedio por día cuenta desde la primera partida', () => {
    expect(resumir([jugada(peru(30, 1)), jugada(peru(30, 2))], AHORA).porDia).toBe(2);
    expect(resumir([jugada(peru(27, 1)), jugada(peru(30, 2))], AHORA).porDia).toBe(0.5);
  });

  it('los gustos se miden sobre las partidas de su juego', () => {
    const l = (o?: string) => jugada(AHORA, 1, { j: 'ludo', ...(o && { o }) });
    expect(gustosDe([l('rp'), l('r'), l(), l(), jugada(AHORA)])).toEqual([
      { juego: 'ludo', titulo: 'Ludo en modo rápido', parte: 50 },
      { juego: 'ludo', titulo: 'Ludo en parejas', parte: 25 },
    ]);
  });

  it('un juego que nadie conoce se cuenta con los demás', () => {
    const datos = [jugada(AHORA), jugada(AHORA, 1, { j: 'nuevo' }), jugada(AHORA, 1, { j: 'nuevo' })];
    expect(porJuego(datos).map((j) => [j.id, j.suyas.length])).toEqual([['nuevo', 2], ['zas', 1]]);
  });
});

it('ahora: separa a quien juega de quien espera, y suma la conexión del panel', () => {
  expect(
    resumirAhora([
      { j: 'ludo', n: 4, c: 5, e: 'jugando' },
      { j: 'ludo', n: 1, c: 1, e: 'esperando' },
      { j: 'bingo', n: 9, c: 10, e: 'jugando' },
    ]),
  ).toEqual({
    jugando: { personas: 13, salas: 2 },
    esperando: { personas: 1, salas: 1 },
    juegos: [
      { id: 'ludo', salas: 2, personas: 5 },
      { id: 'bingo', salas: 1, personas: 9 },
    ],
    conexiones: 17,
  });
});

it('la escala es redonda, cubre el máximo y no se llena de líneas', () => {
  expect(escala(0)).toEqual([0, 1, 2]);
  expect(escala(3)).toEqual([0, 1, 2, 3]);
  expect(escala(79)).toEqual([0, 20, 40, 60, 80]);
  for (let n = 1; n < 3_000; n++) {
    const e = escala(n);
    expect(e.at(-1)!).toBeGreaterThanOrEqual(n);
    expect(e.length).toBeGreaterThanOrEqual(3);
    expect(e.length).toBeLessThanOrEqual(5);
  }
});

it('los textos van con coma de miles y fechas de Perú', () => {
  expect(numero(1060)).toBe('1,060');
  expect(numero(2.54)).toBe('2.5');
  expect(numero(35.3)).toBe('35');
  expect(entreFechas(peru(1, 0), AHORA)).toMatch(/^1\D+30 de diciembre$/);
  expect(deTramo({ desde: peru(25, 0), hasta: peru(26, 0) - 1, total: 1 })).toMatch(/^viernes,? 25 de diciembre: 1 partida$/);
});
