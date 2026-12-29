// «¡Última!» y «¡Pillado!»: quién puede acusar, cuándo, y qué pasa con cortes y relevos.
import { describe, expect, it } from 'vitest';
import { aplicar, type EstadoOcho } from '../src/juegos/ocho-locos/motor';
import { Guardado } from '../src/juegos/ocho-locos/red/mensajes';
import { vistaPara } from '../src/juegos/ocho-locos/red/vista';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import * as v from 'valibot';
import { actuar, contexto, correrHasta, hacer, jugar, manoDe, montar, pasarTiempo, turnoDe, ventanaDe, type Montaje } from './ocho-apoyo';

/** A tiene dos cartas y juega la que sirve. */
const base = (extra: Montaje = {}) => montar({ manos: { A: ['f1', 'l2'] }, mazo: ['c9', 'c7', 'c6', 'c4'], ...extra });
const sinGritar = (extra?: Montaje) => jugar(base(extra), 'f1', {}, 1_000);
const gritando = (extra?: Montaje) => jugar(base(extra), 'f1', { ultima: true }, 1_000);
const id = (e: EstadoOcho, de = 'A') => ventanaDe(e, de)!.id;
const acusar = (e: EstadoOcho, quien: string, ahora = 2_000) => hacer(e, quien, { tipo: 'acusar', ventanaId: id(e) }, ahora);
const sala = {} as DatosDeSala;

describe('el grito', () => {
  it('encendido al jugar, lo ven todos y acusar cuesta 1, una sola vez por persona', () => {
    const e = gritando();
    expect(e.sucesos.map((s) => s.tipo)).toEqual(['juega', 'grito']);
    expect(vistaPara(e, sala, 'A').grite).toBe(true);
    let r = acusar(e, 'B');
    expect(manoDe(r, 'B')).toHaveLength(3);
    expect(manoDe(r, 'A')).toHaveLength(1);
    expect(r.sucesos.at(-1)).toMatchObject({ tipo: 'acusa_mal', jugadorId: 'B', acusadoId: 'A', cuantas: 1 });
    expect(ventanaDe(r, 'A')!.acusaron).toEqual(['B']);
    expect(actuar(r, 'B', { tipo: 'acusar', ventanaId: id(r) }, 2_100).negado).toBe('jugada_invalida');
    // Otra persona también puede equivocarse.
    r = acusar(r, 'C', 2_200);
    expect(manoDe(r, 'C')).toHaveLength(3);
  });

  it('el botón encendido con más cartas no hace nada', () => {
    const e = jugar(base({ manos: { A: ['f1', 'l2', 'l3'] } }), 'f1', { ultima: true });
    expect(e.partida!.ventanas).toEqual([]);
    expect(e.sucesos.map((s) => s.tipo)).toEqual(['juega']);
  });

  it('sin gritar, la mesa ve lo mismo: la ventana y todo lo demás, número por número', () => {
    const [con, sin] = [gritando(), sinGritar()];
    for (const para of ['B', 'C', null]) {
      const vista = vistaPara(con, sala, para);
      vista.sucesos = vista.sucesos.filter((s) => s.tipo !== 'grito');
      expect(JSON.stringify(vista)).toBe(JSON.stringify(vistaPara(sin, sala, para)));
    }
    expect(vistaPara(sin, sala, 'A').grite).toBe(false);
    // Y sigue igual después de la siguiente jugada.
    const [r, s] = [hacer(con, 'B', { tipo: 'robar' }, 2_000), hacer(sin, 'B', { tipo: 'robar' }, 2_000)];
    expect(r.partida).toEqual(s.partida);
    expect(r.sucesos.filter((x) => x.tipo !== 'grito')).toEqual(s.sucesos);
  });

  it('tarde y antes que nadie, salva; repetido, sin efecto', () => {
    let e = sinGritar();
    e = hacer(e, 'A', { tipo: 'gritar', ventanaId: id(e) }, 1_500);
    expect(e.sucesos.at(-1)).toMatchObject({ tipo: 'grito', jugadorId: 'A' });
    const otra = hacer(e, 'A', { tipo: 'gritar', ventanaId: id(e) }, 1_600);
    expect(otra.sucesos).toEqual(e.sucesos);
    expect(manoDe(acusar(e, 'B'), 'B')).toHaveLength(3);
  });

  it('nadie grita por otro', () => {
    const e = sinGritar();
    expect(actuar(e, 'B', { tipo: 'gritar', ventanaId: id(e) }).negado).toBe('tarde');
  });
});

describe('«¡Pillado!»', () => {
  it('sin haber gritado roba 2 una sola vez, aunque dos acusen a la vez', () => {
    const e = sinGritar();
    const ventanaId = id(e);
    const r = acusar(e, 'C');
    expect(manoDe(r, 'A')).toHaveLength(3);
    expect(r.partida!.ventanas).toEqual([]);
    expect(r.sucesos.at(-1)).toMatchObject({ tipo: 'pillado', jugadorId: 'C', acusadoId: 'A', cuantas: 2 });
    const segundo = actuar(r, 'B', { tipo: 'acusar', ventanaId }, 2_001);
    expect(segundo.negado).toBe('tarde');
    expect(manoDe(segundo.estado, 'B')).toHaveLength(2);
    expect(manoDe(segundo.estado, 'A')).toHaveLength(3);
    // Y ya es tarde para gritar.
    expect(actuar(r, 'A', { tipo: 'gritar', ventanaId }, 2_002).negado).toBe('tarde');
  });

  it('se cierra aunque no queden cartas que robar', () => {
    const e = sinGritar({ sobrantes: 'C', mazo: [] });
    // Solo queda la de arriba: no hay nada que barajar.
    e.privado.manos.C!.push(...(e.privado.descarte.splice(0, 1) as number[] as never[]));
    const r = acusar(e, 'B');
    expect(r.partida!.ventanas).toEqual([]);
    expect(r.sucesos.at(-1)).toMatchObject({ tipo: 'pillado', cuantas: 0 });
  });

  it('nadie se acusa a sí mismo ni a su pareja', () => {
    const e = sinGritar({ jugadores: ['A', 'C', 'B', 'D'], opciones: { parejas: true } });
    for (const quien of ['A', 'B', 'intruso']) {
      expect(actuar(e, quien, { tipo: 'acusar', ventanaId: id(e) }, 2_000).negado).toBe('jugada_invalida');
    }
    expect(manoDe(acusar(e, 'C'), 'A')).toHaveLength(3);
  });

  it('quien robó deja de tener una carta y ya no se le acusa', () => {
    // El +2 le cae a quien tenía una.
    let e = sinGritar({ manos: { A: ['f1', 'l2'], B: ['f+2', 'l1'] }, opciones: { acumular: false } });
    e = jugar(e, 'f+2', {}, 2_000);
    // El +2 salta a C, así que el turno vuelve a A, que sigue con una.
    expect(turnoDe(e)).toBe('A');
    expect(ventanaDe(e, 'A')).toBeDefined();
    e = jugar(montar({ opciones: { acumular: false }, mazo: ['l9'], manos: { A: ['f1', 'l2'], B: ['c1', 'c2'], C: ['f+2', 'l1'] } }), 'f1');
    e = hacer(e, 'B', { tipo: 'robar' });
    e = jugar(e, 'f+2');
    expect(manoDe(e, 'A')).toHaveLength(3);
    expect(ventanaDe(e, 'A')).toBeUndefined();
    expect(e.privado.gritaron).toEqual([]);
  });

  it('dura hasta que vuelve el turno, y como mínimo 4 s', () => {
    let e = sinGritar();
    e = hacer(e, 'B', { tipo: 'robar' }, 1_100);
    e = hacer(e, 'C', { tipo: 'robar' }, 1_200);
    expect(turnoDe(e)).toBe('A');
    expect(ventanaDe(e, 'A')!.volvio).toBe(true);
    expect(correrHasta(e, 4_999).partida!.ventanas).toHaveLength(1);
    const cerrada = correrHasta(e, 5_000);
    expect(cerrada.partida!.ventanas).toEqual([]);
    expect(cerrada.version).toBe(e.version + 1);
    expect(actuar(cerrada, 'B', { tipo: 'acusar', ventanaId: id(e) }, 5_000).negado).toBe('tarde');
  });

  it('pasados los 4 s sigue abierta hasta su turno, y ahí se cierra', () => {
    let e = hacer(correrHasta(sinGritar({ manos: { A: ['f1', 'f2'] } }), 60_000), 'B', { tipo: 'robar' }, 60_000);
    expect(ventanaDe(e, 'A')).toBeDefined();
    e = hacer(e, 'C', { tipo: 'robar' }, 61_000);
    expect(e.partida!.ventanas).toEqual([]);
    // Y su última carta ya no espera.
    expect(jugar(e, 'f2', {}, 61_001).partida!.fase).toBe('finPartida');
  });
});

describe('entre dos, la última carta espera', () => {
  const entreDos = (carta: 'fs' | 'fv') =>
    jugar(base({ jugadores: ['A', 'B'], opciones: { segundos: 20 }, manos: { A: [carta, 'f1'] } }), carta, {}, 1_000);

  it.each(['fs', 'fv'] as const)('tras %s no puede jugarla hasta los 4 s, y el reloj empieza después', (carta) => {
    const e = entreDos(carta);
    expect(turnoDe(e)).toBe('A');
    expect(e.partida!.turno!.limite).toBe(5_000 + 20_000);
    const cartaId = e.privado.manos.A![0]! as number as never;
    const casi = correrHasta(e, 4_999);
    const antes = actuar(casi, 'A', { tipo: 'jugar', carta: cartaId }, 4_999);
    expect(antes.negado).toBe('espera');
    expect(manoDe(hacer(casi, 'B', { tipo: 'acusar', ventanaId: id(e) }, 4_999), 'A')).toHaveLength(3);
    expect(jugar(casi, 'f1', {}, 5_000).partida!.fase).toBe('finPartida');
  });

  it('mientras tanto puede robar, también con «hasta que salga»', () => {
    for (const hastaQueSalga of [false, true]) {
      const e = jugar(base({ jugadores: ['A', 'B'], opciones: { hastaQueSalga }, manos: { A: ['fs', 'f1'] } }), 'fs');
      const r = hacer(e, 'A', { tipo: 'robar' }, 100);
      expect(manoDe(r, 'A').length).toBeGreaterThan(1);
      expect(r.partida!.ventanas).toEqual([]);
    }
  });
});

describe('cortes, relevo y recarga', () => {
  const corto = (opciones = {}) => sinGritar({ jugadores: ['A', 'B'], opciones, manos: { A: ['fs', 'f1'] } });

  it.each([{ segundos: null }, { segundos: 20 as const }])('sin red el plazo se conserva (%o)', (opciones) => {
    const e = jugar(base({ jugadores: ['A', 'B'], opciones, manos: { A: ['fs', 'f1'] } }), 'fs', {}, 1_000);
    const quieto = pasarTiempo(e, 100_000, true);
    expect(ventanaDe(quieto, 'A')!.minimo).toBe(5_000 + 99_000);
    expect(pasarTiempo(quieto, 100_500).partida!.ventanas).toHaveLength(1);
    // Lo mismo si el equipo de quien dirige se durmió.
    const dormido = pasarTiempo(e, 100_000);
    expect(ventanaDe(dormido, 'A')!.minimo).toBe(104_000);
    expect(turnoDe(dormido)).toBe('A');
  });

  it('la copia guardada conserva la ventana y el grito ya dado', () => {
    for (const e of [gritando(), corto()]) {
      const leida = v.parse(Guardado, JSON.parse(JSON.stringify(e)));
      expect(leida).toEqual(e);
    }
    const leida = v.parse(Guardado, JSON.parse(JSON.stringify(gritando())));
    expect(manoDe(acusar(leida, 'B'), 'B')).toHaveLength(3);
    const olvido = v.parse(Guardado, JSON.parse(JSON.stringify(sinGritar())));
    expect(manoDe(acusar(olvido, 'B'), 'A')).toHaveLength(3);
  });

  it('salir cierra la ventana y al terminar no queda ninguna', () => {
    const e = gritando();
    const fuera = aplicar(e, { tipo: 'salir', jugadorId: 'A' }, contexto()).estado;
    expect(fuera.partida!.ventanas).toEqual([]);
    expect(fuera.privado.gritaron).toEqual([]);
    const fin = jugar(sinGritar({ manos: { A: ['f1', 'l2'], B: ['f3'] } }), 'f3');
    expect(fin.partida).toMatchObject({ fase: 'finPartida', ventanas: [] });
  });
});
