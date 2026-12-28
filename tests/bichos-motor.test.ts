import { describe, expect, it } from 'vitest';
import {
  aplicar,
  avanzar,
  azarCripto,
  cartaDe,
  cartasDe,
  crearEstado,
  jugadasValidas,
  TOTAL_CARTAS,
  type EstadoBichos,
  type Objetivo,
} from '../src/juegos/bichos/motor';
import {
  actuar,
  comprobarCartas,
  contexto,
  cuerpoDe,
  descarteDe,
  enMano,
  jugar,
  manoDe,
  montar,
  nombreDe,
  organoDe,
  type Montaje,
} from './bichos-apoyo';

const opciones = (e: EstadoBichos, id: string, nombre: string) =>
  jugadasValidas(
    e.partida!.puestos.map((p) => ({ ...p, cartas: e.privado.manos[p.id]!.length })),
    id,
    enMano(e, id, nombre),
  );

/** La jugada no se ofrece ni se acepta, y no cambia nada. */
function rechazada(e: EstadoBichos, nombre: string, objetivo?: Objetivo, motivo = 'jugada_invalida') {
  const id = e.partida!.turno!.jugadorId;
  const r = actuar(e, id, { tipo: 'jugar', carta: enMano(e, id, nombre), objetivo });
  expect(r.negado).toBe(motivo);
  expect(r.estado).toBe(e);
}

function sinJugada(e: EstadoBichos, nombre: string, objetivo?: Objetivo) {
  expect(opciones(e, e.partida!.turno!.jugadorId, nombre)).toEqual({ tipo: 'ninguna' });
  rechazada(e, nombre, objetivo);
}

const sucesos = (e: EstadoBichos) => e.sucesos.map((s) => s.tipo);

describe('mazo y reparto', () => {
  const sala = (n: number) =>
    Array.from({ length: n }, (_, i) => `J${i}`).reduce(
      (e, id) => aplicar(e, { tipo: 'unir', jugadorId: id, apodo: id }, contexto()).estado,
      crearEstado(),
    );

  it('tiene 68 cartas con las cantidades exactas, y con Viti una más', () => {
    expect(cartasDe({ expansion: false, viti: false })).toEqual(Array.from({ length: 68 }, (_, i) => i));
    expect(cartasDe({ expansion: false, viti: true })).toHaveLength(69);
    const cuenta: Record<string, number> = {};
    for (const id of cartasDe({ expansion: false, viti: true })) cuenta[nombreDe(id)] = (cuenta[nombreDe(id)] ?? 0) + 1;
    expect(cuenta).toEqual({
      Or: 5, Ov: 5, Oa: 5, Oy: 5, Om: 1,
      Br: 4, Bv: 4, Ba: 4, By: 4, Bm: 1,
      Mr: 4, Mv: 4, Ma: 4, My: 4, Mm: 4,
      contagio: 2, ladron: 3, trasplante: 3, guante: 1, error: 1, viti: 1,
    });
    expect(nombreDe(68)).toBe('viti');
    expect(() => cartaDe(102)).toThrow();
  });

  it('la expansión suma 33 cartas: 102 en total', () => {
    expect(cartasDe({ expansion: true, viti: true })).toHaveLength(TOTAL_CARTAS);
    const cuenta: Record<string, number> = {};
    for (const id of cartasDe({ expansion: true, viti: false }).filter((c) => c >= 68)) {
      cuenta[nombreDe(id)] = (cuenta[nombreDe(id)] ?? 0) + 1;
    }
    expect(cuenta).toEqual({
      Or: 1, Ov: 1, Oa: 1, Oy: 1, Og: 1,
      'Br+': 2, 'Bv+': 2, 'Ba+': 2, 'By+': 2, 'Bm+': 1,
      'Mr+': 1, 'Mv+': 1, 'Ma+': 1, 'My+': 1, 'Mm+': 3,
      burbuja: 4, trueque: 2, cafecito: 2, frasco: 4,
    });
  });

  it.each([2, 3, 4, 5, 6])('reparte 3 cartas a cada uno de %i jugadores', (n) => {
    const e = aplicar(sala(n), { tipo: 'iniciar' }, contexto(1000, azarCripto)).estado;
    expect(Object.values(e.privado.manos).map((m) => m.length)).toEqual(Array(n).fill(3));
    expect(e.privado.mazo.length).toBe(68 - 3 * n);
    expect(e.partida!.turno!.limite).toBe(61_000);
    expect(sucesos(e)).toEqual(['empieza']);
    comprobarCartas(e);
  });

  it('empieza quien diga el azar', () => {
    for (const [valor, quien] of [[0, 'J0'], [0.5, 'J1'], [0.99, 'J2']] as const) {
      const e = aplicar(sala(3), { tipo: 'iniciar' }, contexto(0, () => valor)).estado;
      expect(e.partida!.turno!.jugadorId).toBe(quien);
    }
  });

  it('exige de 2 a 6, no admite un séptimo ni iniciar dos veces', () => {
    expect(aplicar(sala(1), { tipo: 'iniciar' }, contexto()).negado).toBe('faltan_jugadores');
    expect(aplicar(sala(6), { tipo: 'unir', jugadorId: 'x', apodo: 'x' }, contexto()).negado).toBe('sala_llena');
    const e = aplicar(sala(2), { tipo: 'iniciar' }, contexto()).estado;
    expect(aplicar(e, { tipo: 'iniciar' }, contexto()).negado).toBe('en_curso');
  });

  it('solo entran los conectados', () => {
    const e = aplicar(sala(3), { tipo: 'conexion', jugadorId: 'J1', conectado: false }, contexto()).estado;
    const jugando = aplicar(e, { tipo: 'iniciar' }, contexto()).estado;
    expect(jugando.partida!.puestos.map((p) => p.id)).toEqual(['J0', 'J2']);
  });

  it('el azar de uso real cae en [0, 1)', () => {
    const valores = Array.from({ length: 1000 }, azarCripto);
    expect(valores.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new Set(valores).size).toBe(1000);
  });
});

describe('turno', () => {
  const base: Montaje = {
    manos: { A: ['Or', 'Bv', 'My'], B: ['Ov'], C: ['Oa'] },
    mazo: ['Ma', 'Mr', 'Mv'],
  };

  it('jugar una carta: se aplica, roba hasta 3 y pasa', () => {
    const antes = montar(base);
    const foto = structuredClone(antes);
    const e = jugar(antes, 'Or');
    expect(antes).toEqual(foto);
    expect(cuerpoDe(e, 'A')).toEqual([['Or']]);
    expect(manoDe(e, 'A')).toEqual(['Bv', 'My', 'Ma']);
    expect(e.partida!.turno).toMatchObject({ jugadorId: 'B', limite: 60_000 });
    expect(e.partida!.turno!.id).not.toBe(1);
    expect(e.version).toBe(1);
  });

  it('descartar varias: caen en el orden elegido y solo se dice cuántas', () => {
    const antes = montar(base);
    const r = actuar(antes, 'A', { tipo: 'descartar', cartas: [enMano(antes, 'A', 'My'), enMano(antes, 'A', 'Or')] });
    expect(r.negado).toBeNull();
    expect(descarteDe(r.estado)).toEqual(['My', 'Or']);
    expect(manoDe(r.estado, 'A')).toEqual(['Bv', 'Ma', 'Mr']);
    expect(r.estado.partida!.turno!.jugadorId).toBe('B');
    expect(r.estado.sucesos).toEqual([{ id: expect.any(Number), tipo: 'descarte', jugadorId: 'A', cuantas: 2 }]);
  });

  it('rechaza lo que no toca y devuelve el mismo estado', () => {
    const e = montar(base);
    const carta = enMano(e, 'A', 'Or');
    const ajena = enMano(e, 'B', 'Ov');
    const casos = [
      [actuar(e, 'B', { tipo: 'jugar', carta: ajena }), 'no_es_tu_turno'],
      [aplicar(e, { tipo: 'jugar', jugadorId: 'A', turnoId: 99, carta }, contexto()), 'no_es_tu_turno'],
      [actuar(e, 'A', { tipo: 'jugar', carta: ajena }), 'no_tienes_esa_carta'],
      [actuar(e, 'A', { tipo: 'jugar', carta, objetivo: { jugador: 'B' } }), 'jugada_invalida'],
      [actuar(e, 'A', { tipo: 'descartar', cartas: [] }), 'jugada_invalida'],
      [actuar(e, 'A', { tipo: 'descartar', cartas: [carta, carta] }), 'jugada_invalida'],
      [actuar(e, 'A', { tipo: 'descartar', cartas: [carta, ajena] }), 'no_tienes_esa_carta'],
    ] as const;
    for (const [r, motivo] of casos) {
      expect(r.negado).toBe(motivo);
      expect(r.estado).toBe(e);
    }
  });

  it('un órgano de un color que ya tengo no se puede', () => {
    sinJugada(montar({ cuerpos: { A: [['Or']] }, manos: { A: ['Or'] } }), 'Or');
    sinJugada(montar({ cuerpos: { A: [['Or', 'Br']] }, manos: { A: ['Or'] } }), 'Or');
  });

  it('el multicolor cuenta como un color más', () => {
    const e = montar({ cuerpos: { A: [['Or'], ['Ov'], ['Oa']] }, manos: { A: ['Om'] } });
    expect(opciones(e, 'A', 'Om')).toEqual({ tipo: 'directa' });
  });
});

/** Pila de B con la que se cruza cada carta; todo de color rojo. */
const ESTADOS = {
  libre: ['Or'],
  infectado: ['Or', 'Br'],
  vacunado: ['Or', 'Mr'],
  inmunizado: ['Or', 'Mr', 'Mr'],
};
type NombreDeEstado = keyof typeof ESTADOS;
const COLUMNAS = Object.keys(ESTADOS) as NombreDeEstado[];

describe('carta contra estado', () => {
  // null: no se puede. Si no, cómo queda la pila y qué se apila en el descarte.
  type Casilla = { pila: string[] | null; descarte: string[] } | null;
  const BICHO: Record<NombreDeEstado, Casilla> = {
    libre: { pila: ['Or', 'Br'], descarte: [] },
    infectado: { pila: null, descarte: ['Or', 'Br', 'Br'] },
    vacunado: { pila: ['Or'], descarte: ['Mr', 'Br'] },
    inmunizado: null,
  };
  const MEDICINA: Record<NombreDeEstado, Casilla> = {
    libre: { pila: ['Or', 'Mr'], descarte: [] },
    infectado: { pila: ['Or'], descarte: ['Br', 'Mr'] },
    vacunado: { pila: ['Or', 'Mr', 'Mr'], descarte: [] },
    inmunizado: null,
  };

  it.each(COLUMNAS)('bicho sobre órgano ajeno %s', (estado) => {
    const e = montar({ cuerpos: { B: [ESTADOS[estado]] }, manos: { A: ['Br'] } });
    const objetivo = { organo: organoDe(e, 'B', 'Or') };
    const casilla = BICHO[estado];
    if (!casilla) return sinJugada(e, 'Br', objetivo);
    const despues = jugar(e, 'Br', objetivo);
    expect(cuerpoDe(despues, 'B')).toEqual(casilla.pila ? [casilla.pila] : []);
    expect(descarteDe(despues)).toEqual(casilla.descarte);
  });

  it.each(COLUMNAS)('medicina sobre órgano propio %s', (estado) => {
    const e = montar({ cuerpos: { A: [ESTADOS[estado]] }, manos: { A: ['Mr'] } });
    const objetivo = { organo: organoDe(e, 'A', 'Or') };
    const casilla = MEDICINA[estado];
    if (!casilla) return sinJugada(e, 'Mr', objetivo);
    const despues = jugar(e, 'Mr', objetivo);
    expect(cuerpoDe(despues, 'A')).toEqual([casilla.pila]);
    expect(descarteDe(despues)).toEqual(casilla.descarte);
  });

  it.each(COLUMNAS)('el bicho no va sobre un órgano propio %s ni la medicina sobre uno ajeno', (estado) => {
    const propio = montar({ cuerpos: { A: [ESTADOS[estado]] }, manos: { A: ['Br'] } });
    sinJugada(propio, 'Br', { organo: organoDe(propio, 'A', 'Or') });
    const ajeno = montar({ cuerpos: { B: [ESTADOS[estado]] }, manos: { A: ['Mr'] } });
    sinJugada(ajeno, 'Mr', { organo: organoDe(ajeno, 'B', 'Or') });
  });

  it.each(COLUMNAS)('un órgano nunca se pone sobre otro ni repite color (%s)', (estado) => {
    sinJugada(montar({ cuerpos: { A: [ESTADOS[estado]] }, manos: { A: ['Or'] } }), 'Or');
  });

  it.each([
    ['libre', true],
    ['infectado', true],
    ['vacunado', true],
    ['inmunizado', false],
  ] as const)('trasplante con un órgano %s: %s', (estado, sePuede) => {
    const e = montar({ cuerpos: { B: [ESTADOS[estado]], C: [['Ov']] }, manos: { A: ['trasplante'] } });
    const objetivo: Objetivo = { organos: [organoDe(e, 'B', 'Or'), organoDe(e, 'C', 'Ov')] };
    if (!sePuede) return sinJugada(e, 'trasplante', objetivo);
    const despues = jugar(e, 'trasplante', objetivo);
    expect(cuerpoDe(despues, 'B')).toEqual([['Ov']]);
    expect(cuerpoDe(despues, 'C')).toEqual([ESTADOS[estado]]);
    expect(descarteDe(despues)).toEqual(['trasplante']);
  });

  it.each([
    ['libre', true],
    ['infectado', true],
    ['vacunado', true],
    ['inmunizado', false],
  ] as const)('ladrón sobre un órgano %s: %s', (estado, sePuede) => {
    const e = montar({ cuerpos: { B: [ESTADOS[estado]] }, manos: { A: ['ladron'] } });
    const objetivo = { organo: organoDe(e, 'B', 'Or') };
    if (!sePuede) return sinJugada(e, 'ladron', objetivo);
    const despues = jugar(e, 'ladron', objetivo);
    expect(cuerpoDe(despues, 'A')).toEqual([ESTADOS[estado]]);
    expect(cuerpoDe(despues, 'B')).toEqual([]);
  });

  it.each([
    ['libre', true],
    ['infectado', false],
    ['vacunado', false],
    ['inmunizado', false],
  ] as const)('contagio hacia un órgano %s: %s', (estado, sePuede) => {
    const e = montar({ cuerpos: { A: [['Or', 'Br']], B: [ESTADOS[estado]] }, manos: { A: ['contagio'] } });
    const bicho = e.partida!.puestos[0]!.cuerpo[0]![1]!;
    const objetivo: Objetivo = { reparto: [[bicho, organoDe(e, 'B', 'Or')]] };
    if (!sePuede) return sinJugada(e, 'contagio', objetivo);
    const despues = jugar(e, 'contagio', objetivo);
    expect(cuerpoDe(despues, 'A')).toEqual([['Or']]);
    expect(cuerpoDe(despues, 'B')).toEqual([['Or', 'Br']]);
  });

  it.each([
    ['libre', false],
    ['infectado', true],
    ['vacunado', false],
    ['inmunizado', false],
  ] as const)('contagio desde un órgano %s: %s', (estado, sePuede) => {
    const e = montar({ cuerpos: { A: [ESTADOS[estado]], B: [['Om']] }, manos: { A: ['contagio'] } });
    const encima = e.partida!.puestos[0]!.cuerpo[0]![1];
    const objetivo: Objetivo = { reparto: encima === undefined ? [] : [[encima, organoDe(e, 'B', 'Om')]] };
    if (!sePuede) return sinJugada(e, 'contagio', objetivo);
    expect(cuerpoDe(jugar(e, 'contagio', objetivo), 'A')).toEqual([['Or']]);
  });

  it.each(COLUMNAS)('cambiazo cambia el cuerpo entero con un órgano %s', (estado) => {
    const e = montar({ cuerpos: { A: [['Ov', 'Bv']], B: [ESTADOS[estado], ['Oa']] }, manos: { A: ['error'] } });
    const despues = jugar(e, 'error', { jugador: 'B' });
    expect(cuerpoDe(despues, 'A')).toEqual([ESTADOS[estado], ['Oa']]);
    expect(cuerpoDe(despues, 'B')).toEqual([['Ov', 'Bv']]);
  });
});

describe('color', () => {
  // [caso, órgano, lo de encima, carta jugada, cómo queda la pila]; null: no se puede.
  // Una pila vacía significa que el órgano se destruyó.
  const CASOS: [string, string, string | null, string, string[] | null][] = [
    ['K1 bicho', 'Or', null, 'Bm', ['Or', 'Bm']],
    ['K1 medicina', 'Or', null, 'Mm', ['Or', 'Mm']],
    ['K2 bicho rojo', 'Om', null, 'Br', ['Om', 'Br']],
    ['K2 bicho azul', 'Om', null, 'Ba', ['Om', 'Ba']],
    ['K2 medicina verde', 'Om', null, 'Mv', ['Om', 'Mv']],
    ['K2 medicina amarilla', 'Om', null, 'My', ['Om', 'My']],
    ['K3', 'Or', 'Bm', 'Ma', ['Or']],
    ['K4', 'Or', 'Bm', 'Ba', null],
    ['K5 rojo', 'Or', 'Bm', 'Br', []],
    ['K5 multicolor', 'Or', 'Br', 'Bm', []],
    ['K6', 'Or', 'Mm', 'Ba', ['Or']],
    ['K7', 'Or', 'Mm', 'Ma', null],
    ['K8 roja', 'Or', 'Mm', 'Mr', ['Or', 'Mm', 'Mr']],
    ['K8 multicolor', 'Or', 'Mm', 'Mm', ['Or', 'Mm', 'Mm']],
    ['K9', 'Om', 'Br', 'Ma', null],
    ['K10', 'Om', 'Mr', 'Ba', null],
    ['K11', 'Om', 'Br', 'Ba', []],
    ['K12', 'Om', 'Mr', 'Ma', ['Om', 'Mr', 'Ma']],
    ['otro color: bicho sobre libre', 'Or', null, 'Ba', null],
    ['otro color: medicina sobre libre', 'Or', null, 'Ma', null],
    ['otro color: segundo bicho', 'Or', 'Br', 'Ba', null],
    ['otro color: segunda medicina', 'Or', 'Mr', 'Ma', null],
    ['otro color: curar', 'Or', 'Br', 'Ma', null],
    ['otro color: quitar la vacuna', 'Or', 'Mr', 'Ba', null],
  ];

  it.each(CASOS)('%s: %s con %s y se juega %s', (_, organo, encima, carta, queda) => {
    const dueno = carta.startsWith('B') ? 'B' : 'A';
    const e = montar({ cuerpos: { [dueno]: [encima ? [organo, encima] : [organo]] }, manos: { A: [carta] } });
    const objetivo = { organo: organoDe(e, dueno, organo) };
    if (!queda) return sinJugada(e, carta, objetivo);
    expect(opciones(e, 'A', carta)).toEqual({ tipo: 'organo', organos: [objetivo.organo] });
    expect(cuerpoDe(jugar(e, carta, objetivo), dueno)).toEqual(queda.length ? [queda] : []);
  });
});

describe('tratamientos', () => {
  it('trasplante: entre rivales o propio, sin repetir color y solo si cambia algo', () => {
    const e = montar({
      cuerpos: { A: [['Or'], ['Ov']], B: [['Oa'], ['Or']], C: [['Or', 'Br']] },
      manos: { A: ['trasplante'] },
    });
    const o = (id: string, n: string) => organoDe(e, id, n);
    const parejas = opciones(e, 'A', 'trasplante');
    expect(parejas.tipo).toBe('pareja');
    const nombres = parejas.tipo === 'pareja' ? parejas.parejas.map((p) => p.map(nombreDe).join()) : [];
    // A-C (Or), B-C (Or) y A-B (verde por azul). Las demás repiten color o no cambian nada.
    expect(nombres.sort()).toEqual(['Or,Or', 'Or,Or', 'Ov,Oa']);
    rechazada(e, 'trasplante', { organos: [o('A', 'Or'), o('B', 'Or')] }); // iguales: no cambia nada
    rechazada(e, 'trasplante', { organos: [o('A', 'Ov'), o('B', 'Or')] }); // A repetiría rojo
    rechazada(e, 'trasplante', { organos: [o('A', 'Or'), o('A', 'Ov')] }); // el mismo jugador
    // En cualquier orden.
    const despues = jugar(e, 'trasplante', { organos: [o('C', 'Or'), o('A', 'Or')] });
    expect(cuerpoDe(despues, 'A')).toEqual([['Or', 'Br'], ['Ov']]);
    expect(cuerpoDe(despues, 'C')).toEqual([['Or']]);
  });

  it('trasplante: dos órganos del mismo color se cambian si llevan algo distinto', () => {
    const e = montar({ cuerpos: { B: [['Or', 'Mr']], C: [['Or', 'Mm']] }, manos: { A: ['trasplante'] } });
    expect(opciones(e, 'A', 'trasplante').tipo).toBe('pareja');
    sinJugada(montar({ cuerpos: { B: [['Or', 'Mr']], C: [['Or', 'Mr']] }, manos: { A: ['trasplante'] } }), 'trasplante');
  });

  it('ladrón: no si ya tengo ese color', () => {
    const e = montar({ cuerpos: { A: [['Or']], B: [['Or']] }, manos: { A: ['ladron'] } });
    sinJugada(e, 'ladron', { organo: organoDe(e, 'B', 'Or') });
  });

  it('cambiazo: no si los dos cuerpos están vacíos', () => {
    sinJugada(montar({ manos: { A: ['error'] } }), 'error', { jugador: 'B' });
    const e = montar({ cuerpos: { B: [['Or']] }, manos: { A: ['error'] } });
    expect(opciones(e, 'A', 'error')).toEqual({ tipo: 'jugador', jugadores: ['B'] });
    rechazada(e, 'error', { jugador: 'C' });
    rechazada(e, 'error', { jugador: 'A' });
  });

  describe('contagio', () => {
    const montaje: Montaje = {
      cuerpos: { A: [['Or', 'Br'], ['Ov', 'Bm']], B: [['Or']], C: [['Oa']] },
      manos: { A: ['contagio'] },
    };

    it('hay que mover el máximo, aunque el bicho multicolor tenga que ceder', () => {
      const e = montar(montaje);
      const [rojo, multi] = e.partida!.puestos[0]!.cuerpo.map((p) => p[1]!);
      const enB = organoDe(e, 'B', 'Or');
      const enC = organoDe(e, 'C', 'Oa');
      rechazada(e, 'contagio', { reparto: [[multi!, enB]] });
      rechazada(e, 'contagio', { reparto: [[rojo!, enB], [multi!, enB]] });
      rechazada(e, 'contagio', { reparto: [[rojo!, enB], [rojo!, enC]] });
      rechazada(e, 'contagio', { reparto: [[rojo!, enC], [multi!, enB]] });
      const despues = jugar(e, 'contagio', { reparto: [[rojo!, enB], [multi!, enC]] });
      expect(cuerpoDe(despues, 'A')).toEqual([['Or'], ['Ov']]);
      expect(cuerpoDe(despues, 'B')).toEqual([['Or', 'Br']]);
      expect(cuerpoDe(despues, 'C')).toEqual([['Oa', 'Bm']]);
      expect(descarteDe(despues)).toEqual(['contagio']);
      expect(despues.sucesos.at(-1)).toMatchObject({ tipo: 'contagio', movidos: [{ duenoId: 'B' }, { duenoId: 'C' }] });
    });
  });
});

describe('victoria', () => {
  const tres = [['Ov'], ['Oa', 'Ma'], ['Oy', 'My', 'My']];

  it('al completar 4 sanos termina antes de robar', () => {
    const e = jugar(montar({ cuerpos: { A: tres }, manos: { A: ['Or', 'Br'] } }), 'Or');
    expect(e.partida).toMatchObject({ fase: 'finPartida', turno: null, ganadores: ['A'] });
    expect(manoDe(e, 'A')).toEqual(['Br']);
    expect(e.sucesos.at(-1)).toMatchObject({ tipo: 'gana', ganadores: ['A'] });
  });

  it('un órgano infectado no cuenta', () => {
    const e = montar({ cuerpos: { A: [['Ov', 'Bv'], ...tres.slice(1)] }, manos: { A: ['Or'] } });
    expect(jugar(e, 'Or').partida!.fase).toBe('turno');
  });

  it('gana quien no tiene el turno', () => {
    const e = montar({ cuerpos: { B: [...tres, ['Or', 'Br']], C: [['Om']] }, manos: { A: ['trasplante'] } });
    const despues = jugar(e, 'trasplante', { organos: [organoDe(e, 'B', 'Or'), organoDe(e, 'C', 'Om')] });
    expect(despues.partida!.ganadores).toEqual(['B']);
  });

  // Jugando no se puede llegar a esto (un intercambio no suma sanos a los dos); se monta a mano.
  it('si dos cuerpos quedan completos, ganan ambos', () => {
    const cuerpo = [['Or'], ['Ov'], ['Oa']];
    const e = montar({
      cuerpos: { A: [...cuerpo, ['Oy']], B: [...cuerpo, ['Om']] },
      manos: { C: ['trasplante'] },
      turno: 'C',
    });
    const despues = jugar(e, 'trasplante', { organos: [organoDe(e, 'A', 'Oy'), organoDe(e, 'B', 'Om')] });
    expect(despues.partida!.ganadores).toEqual(['A', 'B']);
  });

  it('tras terminar no se juega y se puede empezar otra', () => {
    const fin = jugar(montar({ cuerpos: { A: tres }, manos: { A: ['Or', 'Br'] } }), 'Or');
    const r = actuar(fin, 'A', { tipo: 'descartar', cartas: [enMano(fin, 'A', 'Br')] });
    expect(r.negado).toBe('no_es_tu_turno');
    const otra = aplicar(fin, { tipo: 'iniciar' }, contexto(0, azarCripto)).estado;
    expect(otra.partida!.puestos.every((p) => p.cuerpo.length === 0)).toBe(true);
    expect(otra.privado.mazo.length).toBe(68 - 9);
    comprobarCartas(otra);
  });
});

describe('descarte y mazo', () => {
  it('orden al destruir: órgano, lo de encima y la carta jugada', () => {
    const e = montar({ cuerpos: { B: [['Or', 'Bm']] }, manos: { A: ['Br'] }, descarte: ['Ov'] });
    expect(descarteDe(jugar(e, 'Br', { organo: organoDe(e, 'B', 'Or') }))).toEqual(['Ov', 'Or', 'Bm', 'Br']);
  });

  it('da vuelta sin barajar a mitad de un robo: la más antigua sale primero', () => {
    const e = montar({
      manos: { A: ['Or', 'Bv', 'My'], B: ['Ov'] },
      mazo: ['Ma'],
      descarte: ['Br', 'Ba', 'By', 'Bm'],
      sobrantes: 'C',
    });
    const r = actuar(e, 'A', { tipo: 'descartar', cartas: e.privado.manos.A!.map((c) => c as number as never) });
    expect(manoDe(r.estado, 'A')).toEqual(['Ma', 'Br', 'Ba']);
    // La siguiente en salir es By; la última, lo recién descartado.
    expect(r.estado.privado.mazo.map(nombreDe).reverse()).toEqual(['By', 'Bm', 'Or', 'Bv', 'My']);
    expect(descarteDe(r.estado)).toEqual([]);
    expect(sucesos(r.estado)).toEqual(['descarte', 'volteo']);
  });

  it('con mazo y descarte vacíos se roba lo que haya', () => {
    const e = montar({ manos: { A: ['Or', 'Bv', 'My'], B: ['Ov'] }, sobrantes: 'C' });
    const despues = jugar(e, 'Or');
    expect(manoDe(despues, 'A')).toEqual(['Bv', 'My']);
    expect(despues.partida!.turno!.jugadorId).toBe('B');
  });

  it('quien llega sin cartas y sin nada que robar pasa', () => {
    const e = montar({ manos: { A: ['Or'], C: ['Ov'] }, jugadores: ['A', 'B', 'C', 'D'], sobrantes: 'D' });
    const despues = jugar(e, 'Or');
    expect(despues.partida!.turno!.jugadorId).toBe('C');
    expect(despues.sucesos.at(-1)).toMatchObject({ tipo: 'sin_cartas', jugadorId: 'B' });
  });

  it('quien llega sin cartas y puede robar, roba y juega', () => {
    const e = montar({ manos: { A: ['Or'] }, mazo: ['Ba', 'By', 'Bm', 'Br'] });
    const despues = jugar(e, 'Or');
    expect(manoDe(despues, 'A')).toEqual(['Ba', 'By', 'Bm']);
    expect(despues.partida!.turno!.jugadorId).toBe('B');
    expect(despues.privado.manos.B!.length).toBe(3);
  });
});

describe('guante', () => {
  const base: Montaje = {
    manos: { A: ['Br', 'Bv', 'Ba'], B: ['guante', 'Ov', 'Oa'], C: ['Mr', 'Mv', 'Ma'] },
    turno: 'B',
  };

  it('equivale a que cada rival robe en su turno y pase: vuelve a jugar la misma persona', () => {
    const e = montar({ ...base, mazo: ['Or', 'Or', 'Or', 'Ov', 'Ov', 'Ov', 'Oy'] });
    const despues = jugar(e, 'guante');
    // Manos en orden de turno desde quien jugó, y el guante arriba.
    expect(descarteDe(despues)).toEqual(['Mr', 'Mv', 'Ma', 'Br', 'Bv', 'Ba', 'guante']);
    expect(manoDe(despues, 'B')).toEqual(['Ov', 'Oa', 'Or']);
    expect(manoDe(despues, 'C')).toEqual(['Or', 'Or', 'Ov']);
    expect(manoDe(despues, 'A')).toEqual(['Ov', 'Ov', 'Oy']);
    expect(despues.partida!.turno!.jugadorId).toBe('B');
    expect(despues.partida!.turno!.id).not.toBe(e.partida!.turno!.id);
    expect(sucesos(despues)).toEqual(['guante']);
  });

  it('con poco mazo voltea el descarte a mitad del reparto', () => {
    const e = montar({ ...base, mazo: ['Or', 'Or'] });
    // Todo lo demás al descarte para que el mazo tenga solo dos cartas.
    e.privado.descarte = e.privado.mazo.splice(0, e.privado.mazo.length - 2);
    const primera = nombreDe(e.privado.descarte[0]!);
    const despues = jugar(e, 'guante');
    expect(manoDe(despues, 'B')).toEqual(['Ov', 'Oa', 'Or']);
    expect(manoDe(despues, 'C')[0]).toBe('Or');
    expect(manoDe(despues, 'C')[1]).toBe(primera);
    expect(sucesos(despues)).toEqual(['guante', 'volteo']);
  });

  it('no se juega si ningún rival tiene cartas', () => {
    sinJugada(montar({ manos: { A: ['guante'] } }), 'guante');
  });
});

describe('tiempo', () => {
  const base: Montaje = { manos: { A: ['Or', 'Bv', 'My'], B: ['Ov'] }, mazo: ['Ma'] };
  /** Llama a `avanzar` cada segundo, como el anfitrión. */
  const hasta = (e: EstadoBichos, fin: number, azar = () => 0.5) => {
    for (let t = 0; t <= fin; t += 1000) e = avanzar(e, contexto(t, azar));
    return avanzar(e, contexto(fin, azar));
  };

  it('al agotarse descarta una al azar, roba y pasa sin decir cuál', () => {
    const inicio = montar(base);
    expect(hasta(inicio, 60_499).partida!.turno!.jugadorId).toBe('A');
    const e = hasta(inicio, 60_500);
    expect(descarteDe(e)).toEqual(['Bv']);
    expect(manoDe(e, 'A')).toEqual(['Or', 'My', 'Ma']);
    expect(e.partida!.turno).toMatchObject({ jugadorId: 'B', limite: 120_500 });
    expect(e.sucesos).toEqual([{ id: expect.any(Number), tipo: 'tiempo', jugadorId: 'A' }]);
    expect(e.version).toBe(1);
  });

  it('una jugada tardía se rechaza y el tiempo se aplica igual', () => {
    const antes = hasta(montar(base), 60_000);
    const carta = enMano(antes, 'A', 'Or');
    const r = aplicar(antes, { tipo: 'jugar', jugadorId: 'A', turnoId: 1, carta }, contexto(60_500));
    expect(r.negado).toBe('no_es_tu_turno');
    expect(r.estado.partida!.turno!.jugadorId).toBe('B');
  });

  it('sin límite no pasa nada', () => {
    const e = hasta(montar({ ...base, segundos: null }), 600_000);
    expect(e.partida!.turno).toEqual({ id: 1, jugadorId: 'A', limite: null });
    expect(e.version).toBe(0);
  });

  it('una suspensión del anfitrión corre el límite', () => {
    const e = avanzar(avanzar(montar(base), contexto(50_000)), contexto(65_000));
    expect(e.partida!.turno).toMatchObject({ jugadorId: 'A', limite: 75_000 });
  });

  it('desconectarse no detiene el reloj ni quita cartas', () => {
    const e = aplicar(montar(base), { tipo: 'conexion', jugadorId: 'A', conectado: false }, contexto()).estado;
    expect(manoDe(e, 'A')).toEqual(['Or', 'Bv', 'My']);
    expect(hasta(e, 60_500).partida!.turno!.jugadorId).toBe('B');
    const sinLimite = hasta({ ...e, segundos: null, partida: { ...e.partida!, turno: { id: 1, jugadorId: 'A', limite: null } } }, 90_000);
    expect(sinLimite.partida!.turno!.jugadorId).toBe('A');
  });
});

describe('salir y expulsar', () => {
  const base: Montaje = {
    cuerpos: { B: [['Or', 'Br'], ['Ov']] },
    manos: { A: ['Oa'], B: ['My', 'Ma'], C: ['Oy'] },
  };
  const salir = (e: EstadoBichos, jugadorId: string, tipo: 'salir' | 'expulsar' = 'salir') => {
    const r = aplicar(e, { tipo, jugadorId }, contexto(5_000));
    expect(r.negado).toBeNull();
    if (r.estado.partida) comprobarCartas(r.estado);
    return r.estado;
  };

  it.each(['salir', 'expulsar'] as const)('%s fuera de turno: mano y cuerpo al descarte', (tipo) => {
    const e = salir(montar(base), 'B', tipo);
    expect(descarteDe(e)).toEqual(['My', 'Ma', 'Or', 'Br', 'Ov']);
    expect(e.partida!.puestos.map((p) => p.id)).toEqual(['A', 'C']);
    expect(e.partida!.turno).toEqual({ id: 1, jugadorId: 'A', limite: 60_000 });
    expect(e.sucesos.at(-1)).toMatchObject({ tipo: 'salio', apodo: 'Apodo B' });
  });

  it.each([
    ['A', 'B'],
    ['B', 'C'],
    ['C', 'A'],
  ])('si sale %s en su turno, pasa a %s', (sale, sigue) => {
    const e = salir(montar({ ...base, turno: sale }), sale);
    expect(e.partida!.turno).toMatchObject({ jugadorId: sigue, limite: 65_000 });
  });

  it('con un solo puesto la partida se detiene', () => {
    const e = salir(salir(montar(base), 'B'), 'C');
    expect(e.partida).toBeNull();
    expect(e.privado).toMatchObject({ manos: {}, mazo: [], descarte: [] });
    expect(sucesos(e).at(-1)).toBe('partida_detenida');
  });

  it('en finPartida los cuerpos finales no cambian', () => {
    const fin = jugar(montar({ cuerpos: { A: [['Ov'], ['Oa'], ['Oy']] }, manos: { A: ['Or'] }, jugadores: ['A', 'B'] }), 'Or');
    const e = salir(salir(fin, 'A'), 'B');
    expect(e.partida).toEqual(fin.partida);
    expect(e.jugadores).toEqual([]);
  });

  it('quien llega con la partida empezada queda para la siguiente y puede irse sin efecto', () => {
    const antes = montar(base);
    const e = aplicar(antes, { tipo: 'unir', jugadorId: 'D', apodo: 'D' }, contexto()).estado;
    expect(e.partida).toEqual(antes.partida);
    expect(salir(e, 'D').sucesos).toEqual([]);
    const sinB = salir(e, 'B');
    expect(sinB.partida!.puestos.map((p) => p.id)).toEqual(['A', 'C']);
  });

  it('quien no está no existe', () => {
    const e = montar(base);
    expect(aplicar(e, { tipo: 'expulsar', jugadorId: 'Z' }, contexto()).negado).toBe('no_existe');
  });
});
