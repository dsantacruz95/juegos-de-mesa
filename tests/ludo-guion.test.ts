import { describe, expect, it } from 'vitest';
import { cuadroEn, programar, type Acto, type Cuadro } from '../src/juegos/ludo/guion';
import { DADO_MS, duraDe, type Color } from '../src/juegos/ludo/motor';
import { sala } from './ludo-apoyo';

/** El reloj de la pantalla va aparte del de la sala. */
const PANTALLA = 500_000;

function preparada(personas = 2) {
  const s = sala(personas);
  s.iniciar();
  s.poner(0, 3, -1, -1, -1);
  s.poner(2, (5 - 26 + 52) % 52, -1, -1, -1);
  const en = () => s.ahora + PANTALLA;
  return {
    s,
    en,
    ver: (previos: readonly Acto[], entrando = false) => programar(previos, s.e.sucesos, en(), s.ahora, entrando),
    /** Un tiro que come: dado, camino y vuelo de vuelta. */
    comer() {
      s.dado(2);
      s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id }, s.deQuien());
    },
  };
}

const pose = (c: Cuadro, color: Color) => c.poses.find((p) => p.color === color && p.ficha === 0)!;
const fin = (actos: readonly Acto[]) => actos.at(-1)!.fin;
/** Lo que queda al terminar de contar coincide con el estado real. */
const esElEstado = (c: Cuadro, partida: { puestos: { color: Color; fichas: number[] }[] }) => {
  expect(c.libre).toBe(true);
  expect(c.poses.map((p) => [p.color, p.a, p.gesto])).toEqual(
    partida.puestos.flatMap((x) => x.fichas.map((a) => [x.color, a, 'quieta'])),
  );
};

describe('guion', () => {
  it('cuenta en orden: el dado rueda, la ficha camina y la comida vuela; hasta el final no está libre', () => {
    const { s, en, ver, comer } = preparada();
    let actos = ver([], true);
    comer();
    actos = ver(actos);
    const [dado, mueve] = actos.slice(-2);
    const a = cuadroEn(s.p, actos, en() + 100);
    expect(a.libre).toBe(false);
    expect(a.dado).toMatchObject({ n: 2, semilla: dado!.suceso.id });
    expect(a.dado!.p).toBeLessThan(1);
    expect(pose(a, 0)).toMatchObject({ a: 3, gesto: 'quieta' });
    expect(pose(a, 2).a).not.toBe(-1);
    expect(pose(cuadroEn(s.p, actos, mueve!.inicio + 100), 0)).toMatchObject({ de: 3, a: 5, gesto: 'camina' });
    expect(pose(cuadroEn(s.p, actos, mueve!.inicio + 500), 2)).toMatchObject({ a: -1, gesto: 'vuelve' });
    esElEstado(cuadroEn(s.p, actos, fin(actos)), s.p);
    // El reloj del turno no se come la animación.
    expect(s.p.turno!.desde + PANTALLA).toBeGreaterThanOrEqual(fin(actos));
  });

  it('varias novedades seguidas se encolan sin pisarse y terminan en el estado real', () => {
    const { s, en, ver, comer } = preparada();
    let actos = ver([], true);
    comer();
    actos = ver(actos);
    s.ahora += 300;
    s.dado(4);
    s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id }, s.deQuien());
    actos = ver(actos);
    for (let i = 1; i < actos.length; i++) expect(actos[i]!.inicio).toBeGreaterThanOrEqual(actos[i - 1]!.fin);
    esElEstado(cuadroEn(s.p, actos, Math.max(fin(actos), en())), s.p);
  });

  it('con la pestaña oculta o muy atrasada salta al resultado, sin repetir en cámara rápida', () => {
    const { s, en, ver } = preparada();
    let actos = ver([], true);
    for (const n of [2, 4, 3] as const) {
      s.tirar(n);
    }
    s.ahora += 60_000;
    actos = ver(actos);
    esElEstado(cuadroEn(s.p, actos, en()), s.p);
  });

  it('al recargar o entrar a mitad del dado se retoma por donde iba, con el mismo número (CL28, CL33)', () => {
    const { s, en, ver, comer } = preparada();
    const antes = ver([], true);
    comer();
    const sigue = ver(antes);
    s.pasar(600);
    const recarga = ver([], true);
    const a = cuadroEn(s.p, recarga, en()).dado!;
    expect(a).toEqual(cuadroEn(s.p, sigue, en()).dado);
    expect(a.p).toBeCloseTo(600 / DADO_MS);
    esElEstado(cuadroEn(s.p, recarga, fin(recarga)), s.p);
  });

  it('tras un relevo, con los mismos sucesos, la pantalla sigue con su reloj y no se entera (CL32)', () => {
    const { s, en, ver, comer } = preparada();
    let actos = ver([], true);
    comer();
    actos = ver(actos);
    const despues = programar(actos, structuredClone(s.e.sucesos), en() + 400, s.ahora - 3_000, false);
    expect(despues).toEqual(actos);
  });

  it('otra partida no deshace jugadas de la anterior sobre el tablero nuevo', () => {
    const { s, en, ver } = preparada();
    s.poner(0, 55, 56, 56, 56);
    let actos = ver([], true);
    s.dado(1);
    s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id }, s.deQuien());
    actos = ver(actos);
    s.hacer({ tipo: 'iniciar' });
    actos = ver(actos);
    expect(actos[0]!.suceso.tipo).toBe('empieza');
    expect(cuadroEn(s.p, actos, en()).poses.every((p) => p.a === -1)).toBe(true);
  });

  it('quien se va con su jugada a medio contar no rompe el cuadro', () => {
    const { s, en, ver, comer } = preparada(3);
    let actos = ver([], true);
    comer();
    actos = ver(actos);
    s.hacer({ tipo: 'salir' }, 'j0');
    actos = ver(actos);
    for (let t = en(); t <= fin(actos) + 100; t += 50) cuadroEn(s.p, actos, t);
    esElEstado(cuadroEn(s.p, actos, fin(actos)), s.p);
  });

  it('cada suceso dura lo mismo en la pantalla que en el motor', () => {
    const { s, ver, comer } = preparada();
    comer();
    for (const acto of ver([], true)) expect(acto.fin - acto.inicio).toBe(duraDe(acto.suceso));
    expect(s.p.turno!.paso).toBe('tirar');
  });
});
