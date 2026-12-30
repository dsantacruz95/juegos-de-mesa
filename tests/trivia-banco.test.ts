// El banco de preguntas: cuántas hay, que quepan en el botón, que no se repitan y que nada delate la correcta.
import { describe, expect, it } from 'vitest';
import { BANCO } from '../src/juegos/trivia/preguntas';
import { MATERIAS } from '../src/juegos/trivia/preguntas/tipos';

const POR_MATERIA = 100;
const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const todas = MATERIAS.flatMap((materia) => BANCO[materia].map((p, i) => ({ ...p, donde: `${materia} ${i + 1}: ${p.texto}` })));

/** Las que no cumplen, para que el fallo diga cuáles. */
const malas = (cumple: (p: (typeof todas)[number]) => boolean) => todas.filter((p) => !cumple(p)).map((p) => p.donde);

describe('el banco', () => {
  it.each(MATERIAS)(`%s tiene al menos ${POR_MATERIA}`, (materia) => {
    expect(BANCO[materia].length).toBeGreaterThanOrEqual(POR_MATERIA);
  });

  it('ninguna se repite, ni entre materias', () => {
    const vistas = new Map<string, string>();
    const repetidas = todas.flatMap((p) => {
      const clave = plano(p.texto);
      const otra = vistas.get(clave);
      vistas.set(clave, p.donde);
      return otra ? [`${p.donde} = ${otra}`] : [];
    });
    expect(repetidas).toEqual([]);
  });

  it('cada una tiene cuatro opciones distintas, también sin tildes ni mayúsculas', () => {
    expect(malas((p) => p.malas.length === 3 && new Set([p.correcta, ...p.malas].map(plano)).size === 4)).toEqual([]);
  });

  it('caben: 90 la pregunta y el dato, 26 cada opción', () => {
    expect(malas((p) => p.texto.length <= 90)).toEqual([]);
    expect(malas((p) => (p.dato?.length ?? 0) <= 90)).toEqual([]);
    expect(malas((p) => [p.correcta, ...p.malas].every((o) => o.length > 0 && o.length <= 26))).toEqual([]);
  });

  it('están bien escritas: signos completos y sin espacios de más', () => {
    expect(malas((p) => /¿[^¿?]+\?$/.test(p.texto))).toEqual([]);
    expect(malas((p) => [p.texto, p.correcta, ...p.malas, p.dato ?? ''].every((t) => t === t.trim() && !/\s\s/.test(t)))).toEqual([]);
    expect(malas((p) => p.dato === undefined || /[.!?»]$/.test(p.dato))).toEqual([]);
  });

  it('la correcta no está escrita en la pregunta', () => {
    expect(malas((p) => !` ${plano(p.texto)} `.includes(` ${plano(p.correcta)} `))).toEqual([]);
  });

  it('alcanza para que una partida no repita respuesta', () => {
    for (const materia of MATERIAS) expect(new Set(BANCO[materia].map((p) => plano(p.correcta))).size, materia).toBeGreaterThan(60);
  });

  it('la más larga no suele ser la correcta', () => {
    for (const materia of MATERIAS) {
      const delata = BANCO[materia].filter((p) => p.malas.every((m) => m.length < p.correcta.length)).length;
      expect(delata / BANCO[materia].length, materia).toBeLessThan(0.45);
    }
  });
});
