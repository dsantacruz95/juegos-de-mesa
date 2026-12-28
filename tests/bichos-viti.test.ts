// Viti, la carta única: cura un bicho propio y deja una tregua hasta el siguiente turno de quien la jugó.
import * as v from 'valibot';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  aplicar,
  crearEstado,
  jugadasValidas,
  VITI,
  type CartaId,
  type EstadoBichos,
  type Objetivo,
  type Oculta,
} from '../src/juegos/bichos/motor';
import { tomarAnfitrion, type Anfitrion } from '../src/juegos/bichos/red/anfitrion';
import { Cliente } from '../src/juegos/bichos/red/cliente';
import { Guardado } from '../src/juegos/bichos/red/mensajes';
import { vistaPara } from '../src/juegos/bichos/red/vista';
import { contarSuceso, porQueNo, vaAPasar } from '../src/juegos/bichos/ui/textos';
import { RedMemoria } from '../src/sala/transporte/memoria';
import {
  abrir,
  actuar,
  contexto,
  cuerpoDe,
  descarteDe,
  enMano,
  jugar,
  manoDe,
  montar,
  motorDe,
  organoDe,
  semilla,
  type Montaje,
} from './bichos-apoyo';

const viti = (m: Montaje) => montar({ viti: true, ...m });

const opciones = (e: EstadoBichos, id: string, nombre: string) =>
  jugadasValidas(
    e.partida!.puestos.map((p) => ({ ...p, cartas: e.privado.manos[p.id]!.length })),
    id,
    enMano(e, id, nombre),
    e.partida!,
  );

function rechazada(e: EstadoBichos, nombre: string, objetivo?: Objetivo) {
  const id = e.partida!.turno!.jugadorId;
  const r = actuar(e, id, { tipo: 'jugar', carta: enMano(e, id, nombre), objetivo });
  expect(r.negado).toBe('jugada_invalida');
  expect(r.estado).toBe(e);
}

const descartar = (e: EstadoBichos) => {
  const id = e.partida!.turno!.jugadorId;
  const r = actuar(e, id, { tipo: 'descartar', cartas: [e.privado.manos[id]![0]! as number as CartaId] });
  expect(r.negado).toBeNull();
  return r.estado;
};

describe('curar con Viti', () => {
  const mesa = () =>
    viti({
      cuerpos: { A: [['Or', 'Br'], ['Ov', 'Bv'], ['Oa']] },
      manos: { A: ['viti'] },
    });

  it('con bichos encima se elige cuál se va; bicho y Viti van al descarte', () => {
    const e = mesa();
    expect(opciones(e, 'A', 'viti')).toEqual({ tipo: 'organo', organos: [organoDe(e, 'A', 'Or'), organoDe(e, 'A', 'Ov')] });
    rechazada(e, 'viti');
    rechazada(e, 'viti', { organo: organoDe(e, 'A', 'Oa') });

    const despues = jugar(e, 'viti', { organo: organoDe(e, 'A', 'Ov') });
    expect(cuerpoDe(despues, 'A')).toEqual([['Or', 'Br'], ['Ov'], ['Oa']]);
    expect(descarteDe(despues)).toEqual(['Bv', 'viti']);
    expect(despues.partida!.tregua).toBe('A');
    expect(despues.partida!.turno!.jugadorId).toBe('B');
    expect(despues.sucesos.at(-1)).toMatchObject({ tipo: 'viti', jugadorId: 'A', organo: organoDe(e, 'A', 'Ov') });
  });

  it('sin ningún bicho solo deja la tregua', () => {
    const e = viti({ cuerpos: { A: [['Or']] }, manos: { A: ['viti'] } });
    expect(opciones(e, 'A', 'viti')).toEqual({ tipo: 'directa' });
    const despues = jugar(e, 'viti');
    expect(despues.partida!.tregua).toBe('A');
    expect(despues.sucesos.at(-1)).toMatchObject({ tipo: 'viti', organo: null });
    expect(descarteDe(despues)).toEqual(['viti']);
  });

  it('curando el cuarto órgano se gana y no queda tregua', () => {
    const e = viti({ cuerpos: { A: [['Or', 'Br'], ['Ov'], ['Oa'], ['Oy']] }, manos: { A: ['viti'] } });
    const despues = jugar(e, 'viti', { organo: organoDe(e, 'A', 'Or') });
    expect(despues.partida).toMatchObject({ fase: 'finPartida', ganadores: ['A'], tregua: null });
  });
});

describe('durante la tregua', () => {
  const mesa = (mano: string) =>
    viti({
      tregua: 'C',
      cuerpos: { A: [['Or', 'Br'], ['Ov']], B: [['Oa'], ['Oy', 'By']], C: [['Or']] },
      manos: { A: [mano], B: ['Mr'], C: ['Mv'] },
    });

  it.each(['Ba', 'ladron', 'trasplante', 'error', 'contagio', 'guante'])('no se puede jugar %s', (nombre) => {
    const e = mesa(nombre);
    expect(opciones(e, 'A', nombre)).toEqual({ tipo: 'ninguna' });
    // Sin tregua la misma carta sí tiene jugada: lo que la frena es Viti.
    const libre = structuredClone(e);
    libre.partida!.tregua = null;
    expect(opciones(libre, 'A', nombre)).not.toEqual({ tipo: 'ninguna' });
    rechazada(e, nombre, nombre === 'Ba' ? { organo: organoDe(e, 'B', 'Oa') } : undefined);
  });

  it.each([
    ['Om', undefined],
    ['Mr', 'Or'],
  ] as const)('sí se puede jugar %s', (nombre, sobre) => {
    const e = mesa(nombre);
    jugar(e, nombre, sobre && { organo: organoDe(e, 'A', sobre) });
  });

  it('y se puede descartar', () => {
    expect(descartar(mesa('guante')).partida!.turno!.jugadorId).toBe('B');
  });
});

describe('cuándo acaba la tregua', () => {
  const mesa = (extra: Montaje = {}) =>
    viti({ manos: { A: ['viti', 'Or', 'Ov'], B: ['Br', 'Bv', 'Ba'], C: ['Mr', 'Mv', 'Ma'] }, ...extra });

  it('al empezar el siguiente turno de quien la jugó', () => {
    let e = jugar(mesa(), 'viti');
    e = descartar(e);
    expect(e.partida).toMatchObject({ tregua: 'A', turno: { jugadorId: 'C' } });
    e = descartar(e);
    expect(e.partida).toMatchObject({ tregua: null, turno: { jugadorId: 'A' } });
  });

  it('aunque ese turno se salte por no tener cartas', () => {
    // Sin mazo ni descarte: A se queda sin qué robar tras jugar.
    const e = viti({ manos: { A: ['viti'], B: ['Br', 'Bv'] }, jugadores: ['A', 'B'], sobrantes: 'B', tregua: 'A', turno: 'B' });
    e.privado.manos.A = [];
    const despues = descartar(e);
    expect(despues.sucesos.map((s) => s.tipo)).toContain('descarte');
    expect(despues.partida!.tregua).toBeNull();
  });

  it.each(['salir', 'expulsar'] as const)('si quien la jugó se va (%s)', (tipo) => {
    const e = jugar(mesa(), 'viti');
    const despues = aplicar(e, { tipo, jugadorId: 'A' }, contexto()).estado;
    expect(despues.partida!.tregua).toBeNull();
  });

  it('si se va otra persona, sigue', () => {
    const e = jugar(mesa(), 'viti');
    const despues = aplicar(e, { tipo: 'salir', jugadorId: 'B' }, contexto()).estado;
    expect(despues.partida).toMatchObject({ tregua: 'A', turno: { jugadorId: 'C' } });
  });

  it('el tiempo agotado no la alarga', () => {
    let e = jugar(mesa({ segundos: 30 }), 'viti');
    for (let ahora = 1_000; e.partida!.turno!.jugadorId !== 'A'; ahora += 1_500) {
      e = aplicar(e, { tipo: 'conexion', jugadorId: 'A', conectado: true }, contexto(ahora)).estado;
    }
    expect(e.partida!.tregua).toBeNull();
  });
});

describe('el mazo de la sala', () => {
  const sala = (conViti: boolean) =>
    ['A', 'B'].reduce(
      (e, id) => aplicar(e, { tipo: 'unir', jugadorId: id, apodo: id }, contexto()).estado,
      crearEstado(null, { expansion: false, viti: conViti }),
    );
  const todas = (e: EstadoBichos) => [...e.privado.mazo, ...e.privado.descarte, ...Object.values(e.privado.manos).flat()];

  it('sin Viti la carta 68 no aparece en ninguna partida', () => {
    for (let caso = 1; caso <= 50; caso++) {
      const e = aplicar(sala(false), { tipo: 'iniciar' }, contexto(0, semilla(caso))).estado;
      expect(todas(e)).toHaveLength(68);
      expect(todas(e)).not.toContain(VITI as number as Oculta);
    }
  });

  it('con Viti hay una sola, y «jugar otra» conserva la elección', () => {
    let e = aplicar(sala(true), { tipo: 'iniciar' }, contexto(0, semilla(1))).estado;
    expect(todas(e).filter((c) => (c as number) === VITI)).toHaveLength(1);
    e.partida!.fase = 'finPartida';
    e = aplicar(e, { tipo: 'iniciar' }, contexto(0, semilla(2))).estado;
    expect(todas(e)).toHaveLength(69);
  });

  it('el estado a mitad de tregua se guarda y se lee igual', () => {
    const e = jugar(viti({ manos: { A: ['viti'], B: ['Br'], C: ['Mr'] } }), 'viti');
    expect(v.parse(Guardado, JSON.parse(JSON.stringify(e)))).toEqual(e);
  });
});

describe('lo que se lee', () => {
  const vista = (e: EstadoBichos, para: string) =>
    vistaPara(
      e,
      { codigo: 'ABCDEF', titulo: 't', ubicacion: 'PE', conClave: false, enLobby: false, entradaAbierta: true, anfitrionId: 'A', fotos: {}, quietoEn: null },
      para,
    );

  it('por qué una carta está frenada, según quién mira', () => {
    const e = viti({ tregua: 'C', manos: { A: ['guante'], C: ['Br'] } });
    const carta = enMano(e, 'A', 'guante');
    expect(porQueNo(carta, vista(e, 'A'), 'A')).toBe('Shhh… Viti duerme. Nadie puede atacar hasta el turno de Apodo C.');
    expect(porQueNo(carta, vista(e, 'C'), 'C')).toBe('Shhh… Viti duerme. Nadie puede atacar hasta tu turno.');
  });

  it('el aviso antes de confirmar y el registro', () => {
    const e = viti({ cuerpos: { A: [['Or', 'Br']] }, manos: { A: ['viti'] } });
    const organo = organoDe(e, 'A', 'Or');
    expect(vaAPasar(vista(e, 'A'), 'A', VITI, { organo })).toBe(
      'Se va el bicho de tu corazón y nadie puede atacar a nadie hasta tu próximo turno.',
    );
    const despues = jugar(e, 'viti', { organo });
    expect(contarSuceso(despues.sucesos.at(-1)!, vista(despues, 'B'), 'B')).toBe(
      'Shhh… Apodo A jugó Viti. Se fue el bicho de su corazón. Nadie puede atacar hasta su turno',
    );
  });
});

describe('relevo a mitad de tregua', () => {
  afterEach(() => vi.useRealTimers());

  it('quien toma el mando conserva la tregua y el mazo de la sala', async () => {
    vi.useFakeTimers();
    const red = new RedMemoria({ retraso: () => 20 });
    const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);
    const equipo = red.transporte('ana');
    const a = await abrir(red, { transport: equipo, apodo: 'Ana', mazoCon: { expansion: false, viti: true } });
    const propio = red.transporte('beto');
    const beto = new Cliente({
      transport: propio,
      codigo: a.codigo,
      apodo: 'beto',
      ahora: Date.now,
      dirigir: () => tomarAnfitrion(a.codigo, { transport: propio, ahora: Date.now, fecha: Date.now }),
    });
    await pasar();
    expect(a.iniciar()).toBeNull();
    await pasar(2_000);

    // Se pone a Viti en la mano de quien tiene el turno.
    const motor = motorDe(a);
    const { jugadorId, id: turnoId } = motor.partida!.turno!;
    const mano = motor.privado.manos[jugadorId]!;
    const cartas = [motor.privado.mazo, ...Object.values(motor.privado.manos)];
    const donde = cartas.find((lista) => lista.includes(VITI as number as Oculta))!;
    if (donde !== mano) [donde[donde.indexOf(VITI as number as Oculta)], mano[0]] = [mano[0]!, VITI as number as Oculta];
    if (jugadorId === beto.vista().jugadorId) beto.jugar(turnoId, VITI);
    else expect(a.jugar(turnoId, VITI)).toBeNull();
    await pasar(2_000);
    expect(beto.vista().estado!.partida!.tregua).toBe(jugadorId);
    expect(manoDe(motorDe(a), jugadorId)).not.toContain('viti');

    red.ausentar(a.codigo, true);
    for (let i = 0; i < 1_200 && !beto.vista().anfitrion; i++) await pasar(100);
    const nuevo = beto.vista().anfitrion as Anfitrion;
    expect(nuevo.estado().partida!.tregua).toBe(jugadorId);
    expect(nuevo.estado().mazoCon).toEqual({ expansion: false, viti: true });
    nuevo.cerrar();
    beto.salir();
    a.cerrar();
  });
});
