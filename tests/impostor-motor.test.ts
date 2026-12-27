import { describe, expect, it } from 'vitest';
import { IDS, type Banco } from '../src/juegos/impostor/motor/categorias';
import {
  AJUSTES, conNombres, crearRonda, debatir, errorDeNombre, pasar, revelar, secretoDe, topeImpostores,
  type Ajustes, type Ronda,
} from '../src/juegos/impostor/motor/motor';

/** Dos palabras por categoría, propias de la prueba. */
const banco = Object.fromEntries(IDS.map((id) => [id, [`${id} uno`, `${id} dos`]])) as unknown as Banco;
const nombres = (n: number) => Array.from({ length: n }, (_, i) => `J${i + 1}`);
/** Azar repetible. */
const semilla = (s = 7) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const ajustes = (parte: Partial<Ajustes> = {}): Ajustes => ({ ...AJUSTES, nombres: nombres(5), ...parte });
const ronda = (parte: Partial<Ajustes> = {}) => crearRonda(ajustes(parte), banco, [], semilla()).ronda;

describe('nombres', () => {
  it('rechaza vacíos, largos y repetidos sin mirar mayúsculas, tildes ni espacios', () => {
    expect(errorDeNombre('   ', [])).toBe('Escribe un nombre.');
    expect(errorDeNombre('a'.repeat(17), [])).toBe('Hasta 16 letras.');
    expect(errorDeNombre('a'.repeat(16), [])).toBeNull();
    expect(errorDeNombre('  maria JOSE ', ['María José'])).toBe('Ya está María José. Agrega algo para distinguirlos.');
    expect(errorDeNombre('MaríaJosé', ['María José'])).not.toBeNull();
    // La ñ sigue siendo ñ.
    expect(errorDeNombre('Nuno', ['Nuño'])).toBeNull();
  });

  it('al editar no choca consigo mismo, y hay un tope de 20', () => {
    expect(errorDeNombre('ana', ['Ana', 'Beto'], 0)).toBeNull();
    expect(errorDeNombre('beto', ['Ana', 'Beto'], 0)).not.toBeNull();
    expect(errorDeNombre('Zoe', nombres(20))).toBe('Son 20 jugadores como máximo.');
    expect(errorDeNombre('Zoe', nombres(20), 3)).toBeNull();
  });
});

describe('impostores', () => {
  it('el tope es 1 con 3 o 4, 2 con 5 o 6 y 3 desde 7', () => {
    expect([3, 4, 5, 6, 7, 20].map(topeImpostores)).toEqual([1, 1, 2, 2, 3, 3]);
  });

  it('al quitar jugadores se recortan', () => {
    expect(conNombres(ajustes({ impostores: 3 }), nombres(4)).impostores).toBe(1);
    expect(conNombres(ajustes({ impostores: 1 }), nombres(9)).impostores).toBe(1);
  });

  it('salen exactamente los elegidos y los demás ven la misma palabra', () => {
    const azar = semilla();
    for (let i = 0; i < 200; i++) {
      const { ronda: r } = crearRonda(ajustes({ nombres: nombres(9), impostores: 3 }), banco, [], azar);
      const secretos = r.nombres.map((_, j) => secretoDe(r, j));
      expect(new Set(r.impostores).size).toBe(3);
      expect(secretos.filter((s) => s.palabra === 'impostor')).toHaveLength(3);
      expect(new Set(secretos.filter((s) => s.palabra !== 'impostor').map((s) => s.palabra))).toEqual(new Set([r.palabra]));
      expect(r.empieza).toBeLessThan(9);
    }
  });

  it('quien empieza puede ser cualquiera, impostor incluido', () => {
    const azar = semilla();
    const empiezan = new Set<number>();
    let impostorEmpieza = 0;
    for (let i = 0; i < 300; i++) {
      const { ronda: r } = crearRonda(ajustes(), banco, [], azar);
      empiezan.add(r.empieza);
      if (r.impostores.includes(r.empieza)) impostorEmpieza++;
    }
    expect(empiezan.size).toBe(5);
    expect(impostorEmpieza).toBeGreaterThan(20);
  });

  it('el secreto son tres textos, sin el dato del rol', () => {
    const r = ronda();
    for (let j = 0; j < 5; j++) expect(Object.keys(secretoDe(r, j)).sort()).toEqual(['detalle', 'palabra', 'rotulo']);
  });

  it('con pista, la última línea es la categoría para todos', () => {
    const r = ronda({ pista: true, categorias: ['peru'] });
    expect(new Set(r.nombres.map((_, j) => secretoDe(r, j).detalle))).toEqual(new Set(['Del Perú']));
    const sin = ronda();
    expect(new Set(sin.nombres.map((_, j) => secretoDe(sin, j).detalle))).toEqual(new Set(['Que no se te note']));
  });
});

describe('el sorteo no está amañado', () => {
  const rondas = (parte: Partial<Ajustes>, n: number) => {
    const azar = semilla(11);
    return Array.from({ length: n }, () => crearRonda(ajustes(parte), banco, [], azar).ronda);
  };
  /** Qué parte de las rondas cumple algo. */
  const parte = (lista: Ronda[], cumple: (r: Ronda) => boolean) => lista.filter(cumple).length / lista.length;

  it('cada puesto sale impostor con la misma frecuencia', () => {
    for (const [total, cuantos] of [[5, 1], [7, 3]] as const) {
      const lista = rondas({ nombres: nombres(total), impostores: cuantos }, 6_000);
      for (let puesto = 0; puesto < total; puesto++) {
        expect(parte(lista, (r) => r.impostores.includes(puesto)), `puesto ${puesto} de ${total}`).toBeCloseTo(cuantos / total, 1);
      }
    }
  });

  it('quien empieza no depende del rol', () => {
    const lista = rondas({ nombres: nombres(7), impostores: 3 }, 6_000);
    for (let puesto = 0; puesto < 7; puesto++) expect(Math.abs(parte(lista, (r) => r.empieza === puesto) - 1 / 7)).toBeLessThan(0.02);
    // Empieza un impostor tantas veces como le toca, ni más ni menos.
    expect(Math.abs(parte(lista, (r) => r.impostores.includes(r.empieza)) - 3 / 7)).toBeLessThan(0.025);
    // Y sabiendo quién empieza no se adivina nada de los demás.
    const primero = lista.filter((r) => r.empieza === 0);
    expect(Math.abs(parte(primero, (r) => r.impostores.includes(1)) - 3 / 7)).toBeLessThan(0.07);
  });

  it('las palabras varían: todas salen, ninguna acapara y las categorías se mezclan', () => {
    const lista = rondas({ categorias: ['animales', 'casa', 'peru'] }, 6_000);
    for (const palabra of ['animales', 'casa', 'peru'].flatMap((c) => [`${c} uno`, `${c} dos`])) {
      expect(Math.abs(parte(lista, (r) => r.palabra === palabra) - 1 / 6), palabra).toBeLessThan(0.025);
    }
  });
});

describe('palabras', () => {
  it('no se repiten hasta agotar las categorías; luego vuelven, sin la última', () => {
    const azar = semilla();
    let usadas: string[] = ['otra de antes'];
    const salidas: string[] = [];
    for (let i = 0; i < 12; i++) {
      const nueva = crearRonda(ajustes({ categorias: ['animales', 'casa'] }), banco, usadas, azar);
      usadas = nueva.usadas;
      salidas.push(nueva.ronda.palabra);
    }
    expect(new Set(salidas.slice(0, 4)).size).toBe(4);
    salidas.forEach((p, i) => expect(p).not.toBe(salidas[i - 1]));
    // Las de categorías no elegidas se conservan.
    expect(usadas).toContain('otra de antes');
  });

  it('con una sola palabra, se repite', () => {
    const una = { ...banco, animales: ['pulpo'] };
    const primera = crearRonda(ajustes({ categorias: ['animales'] }), una, [], semilla());
    expect(crearRonda(ajustes({ categorias: ['animales'] }), una, primera.usadas, semilla()).ronda.palabra).toBe('pulpo');
  });

  it('no arranca sin jugadores o sin palabras', () => {
    expect(() => crearRonda(ajustes({ nombres: nombres(2) }), banco, [], semilla())).toThrow();
    expect(() => crearRonda(ajustes({ categorias: [] }), banco, [], semilla())).toThrow();
  });
});

describe('fases', () => {
  it('reparto, listos, debate y revelada, sin saltos ni vuelta atrás', () => {
    let r: Ronda = ronda({ nombres: nombres(3), debate: 3 });
    expect(debatir(r, 0)).toBe(r);
    expect(revelar(r)).toBe(r);
    r = pasar(pasar({ ...r, vista: true }));
    expect([r.fase, r.turno, r.vista]).toEqual(['reparto', 2, false]);
    r = pasar(r);
    expect(r.fase).toBe('listos');
    expect(pasar(r)).toBe(r);
    r = debatir(r, 1_000);
    expect([r.fase, r.fin]).toEqual(['debate', 181_000]);
    r = revelar(r);
    expect([r.fase, r.fin]).toEqual(['revelada', null]);
    expect(debatir(r, 0)).toBe(r);
  });

  it('sin reloj no hay hora de fin', () => {
    let r = ronda({ nombres: nombres(3) });
    r = pasar(pasar(pasar(r)));
    expect(debatir(r, 5).fin).toBeNull();
  });
});
