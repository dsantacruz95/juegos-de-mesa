import { describe, expect, it } from 'vitest';
import * as m from '../src/juegos/bingo/motor';
import { semilla } from './apoyo';
import { sala } from './bingo-apoyo';

const columna = m.bit(0) | m.bit(5) | m.bit(10) | m.bit(15);
const esquinas = m.objetivoDe('esquinas');

describe('cartillas', () => {
  it('CB4: cada columna en su rango, sin repetir y con el centro libre', () => {
    const azar = semilla(2);
    for (let i = 0; i < 500; i++) {
      const numeros = m.nuevaCartilla(azar, m.TODAS, [], []);
      expect(m.cartillaValida(numeros)).toBe(true);
      expect(numeros[m.CENTRO]).toBe(0);
    }
    const buena = m.nuevaCartilla(azar, m.TODAS, [], []);
    expect(m.cartillaValida(buena.map((n, i) => (i === 0 ? buena[5]! : n)))).toBe(false);
    expect(m.cartillaValida(buena.map((n, i) => (i === 0 ? 75 : n)))).toBe(false);
  });

  it('CB5: ninguna repite a otra, tampoco a una descartada', () => {
    const s = sala(20, m.objetivoDe('full'), 3);
    for (let vuelta = 0; vuelta < 10; vuelta++) {
      for (let i = 0; i < 20; i++) {
        s.pasar(1_000);
        expect(s.hacer({ tipo: 'cambiar', cartilla: s.puesto(`j${i}`).cartilla.id }, `j${i}`)).toBeNull();
      }
    }
    expect(s.e.privado.entregadas).toHaveLength(220);
    expect(new Set(s.e.privado.entregadas).size).toBe(220);
  });

  it('una ya entregada se vuelve a sortear', () => {
    const azar = semilla(9);
    const primera = m.nuevaCartilla(azar, m.TODAS, [], []);
    const otra = m.nuevaCartilla(semilla(9), m.TODAS, [m.claveDe(primera, m.TODAS)], []);
    expect(otra).not.toEqual(primera);
    expect(() => m.nuevaCartilla(() => 0, m.TODAS, [], [m.nuevaCartilla(() => 0, m.TODAS, [], [])])).toThrow();
  });

  it('CB6: 4 casillas en una sola columna alcanzan para 20', () => {
    const azar = semilla(1);
    for (let vuelta = 0; vuelta < 100; vuelta++) {
      const vigentes: number[][] = [];
      for (let i = 0; i < 20; i++) vigentes.push(m.nuevaCartilla(azar, columna, [], vigentes));
      expect(new Set(vigentes.map((c) => m.claveDe(c, columna))).size).toBe(20);
    }
  });

  it('CB6: al cambiar la figura, se reemplaza la que llegó después y solo a ella se le avisa', () => {
    const s = sala(3, m.objetivoDe('full'));
    const de = (id: string) => s.puesto(id).cartilla;
    // Se fuerza la coincidencia: j2 con las mismas esquinas que j0.
    for (const i of [0, 4, 20, 24]) de('j2').numeros[i] = de('j0').numeros[i]!;
    const antes = [de('j0'), de('j1')];
    expect(s.hacer({ tipo: 'objetivo', objetivo: esquinas })).toBeNull();
    expect([de('j0'), de('j1')]).toEqual(antes);
    expect(de('j2').reemplazo).toBe(true);
    const claves = ['j0', 'j1', 'j2'].map((id) => m.claveDe(de(id).numeros, esquinas.casillas));
    expect(new Set(claves).size).toBe(3);
  });

  it('las descartadas que se recuerdan tienen tope', () => {
    const s = sala(1);
    for (let i = 0; i < m.MAX_ENTREGADAS + 5; i++) {
      s.pasar(1_000);
      s.hacer({ tipo: 'cambiar', cartilla: s.puesto('j0').cartilla.id }, 'j0');
    }
    expect(s.e.privado.entregadas).toHaveLength(m.MAX_ENTREGADAS);
  });
});
