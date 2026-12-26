import { describe, expect, it } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import {
  avanzar,
  BLOQUEO_ELIMINADO_MS,
  BLOQUEO_MS,
  categoriaDe,
  crearMesa,
  ELIMINADO_MS,
  INICIO_MS,
  noVale,
  pausar,
  restante,
  seguir,
  siguienteRonda,
  tocar,
  type Mesa,
} from '../src/juegos/zas/mesa/motor';
import { PUNTOS_PARA_GANAR, TURNO_MS } from '../src/juegos/zas/motor/constantes';
import { LETRAS } from '../src/juegos/zas/motor/letras';

const azar = () => 0.5;

/** Reloj de prueba sobre una partida. */
function jugar(jugadores = 3) {
  let ahora = 1_000;
  const juego = {
    m: crearMesa(jugadores, CATEGORIAS, ahora, azar),
    get ahora() {
      return ahora;
    },
    pasan(ms: number) {
      ahora += ms;
      juego.m = avanzar(juego.m, ahora);
      return juego.m;
    },
    hacer(cambio: (m: Mesa, ahora: number) => Mesa) {
      return (juego.m = cambio(juego.m, ahora));
    },
    tocar(letra: (typeof LETRAS)[number]) {
      return (juego.m = tocar(juego.m, letra, ahora));
    },
    /** Hasta que se le acaba el tiempo a quien juega y sigue la partida. */
    cae() {
      juego.pasan(TURNO_MS);
      return juego.pasan(ELIMINADO_MS);
    },
    empieza() {
      return juego.pasan(INICIO_MS);
    },
  };
  return juego;
}

describe('modo mesa', () => {
  it('admite de 2 a 8 jugadores', () => {
    expect(() => crearMesa(1, CATEGORIAS, 0, azar)).toThrow();
    expect(() => crearMesa(9, CATEGORIAS, 0, azar)).toThrow();
    expect(crearMesa(8, CATEGORIAS, 0, azar).puntos).toHaveLength(8);
  });

  it('cuenta primero y después corren 10 s', () => {
    const j = jugar();
    expect(j.m.fase).toBe('cuenta');
    expect(j.tocar('A').usadas).toEqual([]);
    j.empieza();
    expect(j.m).toMatchObject({ fase: 'turno', turno: 0 });
    expect(restante(j.m, j.ahora)).toBe(TURNO_MS);
  });

  it('tocar una letra la apaga, pasa el turno y reinicia el reloj', () => {
    const j = jugar();
    j.empieza();
    j.pasan(6_000);
    j.tocar('C');
    expect(j.m).toMatchObject({ turno: 1, usadas: ['C'] });
    expect(restante(j.m, j.ahora)).toBe(TURNO_MS);
    j.pasan(BLOQUEO_MS);
    expect(j.tocar('C').turno).toBe(1);
  });

  it('ignora el doble toque y otra letra justo tras el cambio de turno', () => {
    const j = jugar();
    j.empieza();
    j.pasan(BLOQUEO_MS);
    j.tocar('A');
    j.pasan(BLOQUEO_MS - 1);
    expect(j.tocar('B')).toMatchObject({ turno: 1, usadas: ['A'] });
    j.pasan(1);
    expect(j.tocar('B')).toMatchObject({ turno: 2, usadas: ['A', 'B'] });
  });

  it('un toque fuera de tiempo no salva', () => {
    const j = jugar();
    j.empieza();
    const tarde = tocar(j.m, 'A', j.ahora + TURNO_MS);
    expect(tarde).toMatchObject({ fase: 'eliminado', turno: 0, usadas: [] });
  });

  it('al llegar a 0 queda fuera y sigue el próximo; el último suma 1 punto', () => {
    const j = jugar();
    j.empieza();
    j.pasan(TURNO_MS);
    expect(j.m).toMatchObject({ fase: 'eliminado', turno: 0, vivos: [false, true, true] });
    j.pasan(ELIMINADO_MS);
    expect(j.m).toMatchObject({ fase: 'turno', turno: 1 });
    j.cae();
    expect(j.m).toMatchObject({ fase: 'finRonda', turno: 2, puntos: [0, 0, 1] });
  });

  it('gana quien llega a 3, y cada ronda empieza otro puesto', () => {
    const j = jugar(2);
    const empiezan: number[] = [];
    while (j.m.fase !== 'finPartida') {
      j.empieza();
      empiezan.push(j.m.turno);
      // En las rondas impares cae quien empieza; en las pares, su rival.
      if (j.m.turno === 1) {
        j.pasan(BLOQUEO_MS);
        j.tocar(LETRAS[0]);
      }
      j.cae();
      if (j.m.fase === 'finRonda') {
        j.pasan(BLOQUEO_ELIMINADO_MS);
        j.hacer(siguienteRonda);
      }
    }
    expect(empiezan).toEqual([0, 1, 0]);
    expect(j.m.turno).toBe(1);
    expect(j.m.puntos).toEqual([0, PUNTOS_PARA_GANAR]);
  });

  it('"No vale" enciende la letra y devuelve el turno completo, una sola vez', () => {
    const j = jugar();
    j.empieza();
    j.pasan(BLOQUEO_MS);
    j.tocar('A');
    j.pasan(4_000);
    j.hacer(noVale);
    expect(j.m).toMatchObject({ fase: 'turno', turno: 0, usadas: [], previo: null });
    expect(restante(j.m, j.ahora)).toBe(TURNO_MS);
    j.pasan(BLOQUEO_MS);
    expect(j.hacer(noVale).turno).toBe(0);
  });

  it('"No vale" tras el ¡ZAS! revive a quien cayó, incluso si ya dio el punto', () => {
    const j = jugar(2);
    j.empieza();
    j.pasan(BLOQUEO_MS);
    j.tocar('A');
    j.pasan(TURNO_MS);
    // Justo al caer no se acepta: un dedo iba a una letra.
    expect(j.hacer(noVale).fase).toBe('eliminado');
    j.pasan(ELIMINADO_MS);
    expect(j.m).toMatchObject({ fase: 'finRonda', puntos: [1, 0] });
    j.pasan(BLOQUEO_ELIMINADO_MS);
    j.hacer(noVale);
    expect(j.m).toMatchObject({ fase: 'turno', turno: 0, vivos: [true, true], puntos: [0, 0], usadas: [] });
  });

  it('con las 20 letras usadas cambia de categoría y siguen los que quedan', () => {
    const j = jugar(3);
    j.empieza();
    j.cae();
    const antes = categoriaDe(j.m);
    for (const letra of LETRAS) {
      j.pasan(BLOQUEO_MS);
      j.tocar(letra);
    }
    expect(j.m).toMatchObject({ fase: 'cuenta', usadas: [], vivos: [false, true, true] });
    expect(categoriaDe(j.m)).not.toBe(antes);
    expect(j.m.turno).not.toBe(0);

    // "No vale" sobre la última letra recupera la categoría y las 19 usadas.
    j.pasan(BLOQUEO_MS);
    j.hacer(noVale);
    expect(categoriaDe(j.m)).toBe(antes);
    expect(j.m.usadas).toHaveLength(19);
  });

  it('la pausa congela el reloj', () => {
    const j = jugar();
    j.empieza();
    j.pasan(3_000);
    j.hacer(pausar);
    j.pasan(60_000);
    expect(j.m.fase).toBe('turno');
    expect(restante(j.m, j.ahora)).toBe(7_000);
    expect(j.tocar('A').usadas).toEqual([]);
    j.hacer(seguir);
    j.pasan(6_999);
    expect(j.m.fase).toBe('turno');
    expect(j.pasan(1).fase).toBe('eliminado');
  });
});
