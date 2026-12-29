// Las reglas de Ocho locos: mazo, turnos, castigos, mazo agotado, parejas y salidas.
import { describe, expect, it } from 'vitest';
import {
  aplicar,
  cartaDe,
  companeroDe,
  crearEstado,
  esLoca,
  MARGEN_MS,
  parejasDe,
  OPCIONES_POR_DEFECTO,
  type CartaId,
  type EstadoOcho,
  type Opciones,
} from '../src/juegos/ocho-locos/motor';
import {
  actuar,
  comprobarCartas,
  contexto,
  correrHasta,
  enMano,
  hacer,
  jugar,
  manoDe,
  montar,
  nombreDe,
  pasarTiempo,
  semilla,
  todas,
  turnoDe,
} from './ocho-apoyo';

function espera(n: number, opciones: Partial<Opciones> = {}): EstadoOcho {
  let e = crearEstado({ ...OPCIONES_POR_DEFECTO, ...opciones });
  for (let i = 0; i < n; i++) {
    e = aplicar(e, { tipo: 'unir', jugadorId: `J${i}`, apodo: `J${i}` }, contexto()).estado;
  }
  return e;
}

const iniciar = (e: EstadoOcho, s = 1) => aplicar(e, { tipo: 'iniciar' }, contexto(0, semilla(s)));
const robar = (e: EstadoOcho, ahora = 0) => hacer(e, turnoDe(e), { tipo: 'robar' }, ahora);
const ultimoSuceso = (e: EstadoOcho) => e.sucesos.at(-1)!;

describe('el mazo y el reparto', () => {
  it('tiene 104 cartas: 24 por color y 8 locos', () => {
    const nombres = todas().map(nombreDe);
    for (const color of ['f', 'c', 'l', 'a']) {
      const suyas = nombres.filter((n) => n.startsWith(color) && n !== 'loco' && n !== 'loco4');
      expect(suyas).toHaveLength(24);
      for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 9, '+2', 's', 'v']) {
        expect(suyas.filter((c) => c === `${color}${n}`)).toHaveLength(2);
      }
    }
    expect(nombres.filter((n) => n === 'loco')).toHaveLength(4);
    expect(nombres.filter((n) => n === 'loco4')).toHaveLength(4);
    expect(nombres).toHaveLength(104);
  });

  it('reparte 7 a cada quien y el descarte abre con un número', () => {
    for (let n = 2; n <= 8; n++) {
      for (let s = 1; s <= 40; s++) {
        const r = iniciar(espera(n), s);
        expect(r.negado).toBeNull();
        const { manos, mazo, descarte } = r.estado.privado;
        expect(Object.values(manos).map((m) => m.length)).toEqual(Array(n).fill(7));
        expect(descarte).toHaveLength(1);
        expect(cartaDe(descarte[0]!).tipo).toBe('numero');
        expect(mazo).toHaveLength(104 - 7 * n - 1);
        comprobarCartas(r.estado);
      }
    }
  });

  it('empieza con 2 a 8 conectados; en parejas, con 4, 6 u 8', () => {
    expect(iniciar(espera(1)).negado).toBe('faltan_jugadores');
    for (const n of [2, 3, 5, 7]) expect(iniciar(espera(n, { parejas: true })).negado).toBe('faltan_jugadores');
    for (const n of [4, 6, 8]) {
      const e = iniciar(espera(n, { parejas: true })).estado;
      // En parejas por orden de entrada, y cada quien enfrente del suyo.
      for (let i = 0; i < n; i += 2) expect(companeroDe(e.partida!.puestos, `J${i}`)).toBe(`J${i + 1}`);
    }
    const uno = aplicar(espera(2), { tipo: 'conexion', jugadorId: 'J1', conectado: false }, contexto()).estado;
    expect(iniciar(uno).negado).toBe('faltan_jugadores');
    expect(aplicar(espera(8), { tipo: 'unir', jugadorId: 'x', apodo: 'x' }, contexto()).negado).toBe('sala_llena');
    expect(iniciar(iniciar(espera(2)).estado).negado).toBe('en_curso');
  });

  it('el primer turno deja margen para el reparto', () => {
    const e = iniciar(espera(3)).estado;
    expect(e.partida!.turno!.limite).toBe(MARGEN_MS.reparto + 30_000);
    expect(e.sucesos).toEqual([{ id: 1, tipo: 'empieza', jugadorId: turnoDe(e) }]);
  });

  it('mezclar parejas cambia quién va con quién, solo en la espera', () => {
    const e = espera(4, { parejas: true });
    for (let s = 1; s <= 20; s++) {
      const despues = aplicar(e, { tipo: 'mezclar', jugadorId: 'J0' }, contexto(0, semilla(s))).estado;
      const par = despues.jugadores.findIndex((j) => j.id === 'J0');
      expect(despues.jugadores[par ^ 1]!.id).not.toBe('J1');
    }
    expect(aplicar(iniciar(e).estado, { tipo: 'mezclar', jugadorId: 'J0' }, contexto()).negado).toBe('en_curso');
    expect(aplicar(espera(4), { tipo: 'mezclar', jugadorId: 'J0' }, contexto()).negado).toBe('jugada_invalida');
  });

  it('con alguien desconectado, mezclar igual cambia las parejas de los demás', () => {
    const e = espera(5, { parejas: true });
    e.jugadores[1]!.conectado = false;
    const parejas = (x: typeof e) => JSON.stringify(parejasDe(x.jugadores.filter((j) => j.conectado).map((j) => j.id)).map((p) => p.sort()).sort());
    for (let s = 1; s <= 200; s++) {
      expect(parejas(aplicar(e, { tipo: 'mezclar', jugadorId: 'J0' }, contexto(0, semilla(s))).estado)).not.toBe(parejas(e));
    }
  });
});

describe('jugar y negar', () => {
  const mesa = () => montar({ arriba: 'f5', manos: { A: ['f1', 'c5', 'l2', 'loco', 'c+2'] } });

  it('vale por color, número, símbolo o con un 8 loco', () => {
    const e = mesa();
    for (const carta of ['f1', 'c5']) expect(turnoDe(jugar(e, carta))).toBe('B');
    expect(jugar(e, 'loco', { color: 'lima' }).partida!.color).toBe('lima');
    const conSimbolo = montar({ arriba: 'fs', manos: { A: ['cs', 'l1'] } });
    expect(turnoDe(jugar(conSimbolo, 'cs'))).toBe('C');
  });

  it('lo que no vale se niega y no cambia nada', () => {
    const e = mesa();
    const jugada = (carta: CartaId, extra: object = {}) => actuar(e, 'A', { tipo: 'jugar', carta, ...extra });
    const negadas = [
      [jugada(enMano(e, 'A', 'l2')), 'jugada_invalida'],
      [jugada(enMano(e, 'A', 'c+2')), 'jugada_invalida'],
      [jugada(enMano(e, 'A', 'loco')), 'jugada_invalida'],
      [jugada(enMano(e, 'A', 'f1'), { color: 'cian' }), 'jugada_invalida'],
      [jugada(enMano(e, 'B', 'c2')), 'no_tienes_esa_carta'],
      [jugada(enMano(e, 'A', 'f1'), { turnoId: 99 }), 'no_es_tu_turno'],
      [actuar(e, 'B', { tipo: 'jugar', carta: enMano(e, 'B', 'c2') }), 'no_es_tu_turno'],
      [actuar(e, 'B', { tipo: 'robar' }), 'no_es_tu_turno'],
      [actuar(e, 'A', { tipo: 'pasar' }), 'jugada_invalida'],
      [actuar(e, 'A', { tipo: 'gritar', ventanaId: 1 }), 'tarde'],
      [actuar(e, 'A', { tipo: 'acusar', ventanaId: 1 }), 'tarde'],
    ] as const;
    for (const [r, motivo] of negadas) {
      expect(r.negado).toBe(motivo);
      expect(r.estado.partida).toEqual(e.partida);
      expect(r.estado.version).toBe(e.version);
    }
  });

  it('la jugada repetida no vale dos veces', () => {
    const e = mesa();
    const carta = enMano(e, 'A', 'f1');
    const despues = hacer(e, 'A', { tipo: 'jugar', carta });
    expect(actuar(despues, 'A', { tipo: 'jugar', carta, turnoId: 1 }).negado).toBe('no_es_tu_turno');
  });
});

describe('robar', () => {
  it('si la robada sirve, se juega solo esa o se pasa', () => {
    const e = montar({ manos: { A: ['f1', 'l2'] }, mazo: ['f9'] });
    const r = robar(e);
    expect(r.partida!.turno).toMatchObject({ jugadorId: 'A', robo: true });
    expect(r.privado.robada).toBe(enMano(r, 'A', 'f9'));
    expect(actuar(r, 'A', { tipo: 'jugar', carta: enMano(r, 'A', 'f1') }).negado).toBe('jugada_invalida');
    expect(actuar(r, 'A', { tipo: 'robar' }).negado).toBe('jugada_invalida');
    expect(turnoDe(jugar(r, 'f9'))).toBe('B');
    const paso = hacer(r, 'A', { tipo: 'pasar' });
    expect(turnoDe(paso)).toBe('B');
    expect(paso.privado.robada).toBeNull();
    expect(manoDe(paso, 'A')).toHaveLength(3);
  });

  it('si no sirve, pasa solo y el suceso no dice cuál fue', () => {
    const r = robar(montar({ mazo: ['l9'] }));
    expect(turnoDe(r)).toBe('B');
    expect(ultimoSuceso(r)).toEqual({ id: expect.any(Number), tipo: 'roba', jugadorId: 'A', cuantas: 1, porque: 'turno' });
  });

  it('«hasta que salga» roba hasta una que sirva y no deja robar teniendo una', () => {
    const opciones = { hastaQueSalga: true };
    const e = montar({ opciones, mazo: ['l9', 'c1', 'f9', 'l3'] });
    const r = robar(e);
    expect(manoDe(r, 'A')).toEqual(['c1', 'l2', 'l9', 'c1', 'f9']);
    expect(r.privado.robada).toBe(enMano(r, 'A', 'f9'));
    expect(ultimoSuceso(r)).toMatchObject({ tipo: 'roba', cuantas: 3 });
    const conUna = montar({ opciones, manos: { A: ['f1', 'l2'] } });
    expect(actuar(conUna, 'A', { tipo: 'robar' }).negado).toBe('jugada_invalida');
    // Al agotarse el tiempo, solo una.
    const lenta = montar({ opciones: { ...opciones, segundos: 30 }, mazo: ['l9', 'l3'] });
    expect(manoDe(pasarTiempo(lenta, 30_500), 'A')).toHaveLength(3);
  });
});

describe('efectos', () => {
  it('con dos, la vuelta hace de salta', () => {
    const e = montar({ jugadores: ['A', 'B'], manos: { A: ['fv', 'fs', 'l1'] } });
    for (const carta of ['fv', 'fs']) {
      const r = jugar(e, carta);
      expect(turnoDe(r)).toBe('A');
      expect(ultimoSuceso(r)).toMatchObject({ tipo: 'salta', jugadorId: 'B' });
    }
  });

  it('con tres, la vuelta cambia el sentido y la salta salta', () => {
    const e = montar({ manos: { A: ['fv', 'fs', 'l1'] } });
    const vuelta = jugar(e, 'fv');
    expect(vuelta.partida!.sentido).toBe(-1);
    expect(turnoDe(vuelta)).toBe('C');
    expect(turnoDe(jugar(e, 'fs'))).toBe('C');
  });

  it('en parejas, la salta deja sin turno a un rival y juega mi compañero', () => {
    const jugadores = ['A', 'C', 'B', 'D'];
    const e = montar({ jugadores, opciones: { parejas: true }, manos: { A: ['fs', 'l1'] } });
    const r = jugar(e, 'fs');
    expect(turnoDe(r)).toBe(companeroDe(jugadores, 'A'));
  });

  it('acumula: +2 sobre +2, +4 sobre +2 y +4 sobre +4; nunca +2 sobre +4', () => {
    let e = montar({ manos: { A: ['f+2', 'l1'], B: ['loco4', 'c+2', 'l1'], C: ['c+2', 'loco4', 'f1'] } });
    e = jugar(e, 'f+2');
    expect(e.partida!.castigo).toBe(2);
    expect(actuar(e, 'B', { tipo: 'jugar', carta: enMano(e, 'B', 'l1') }).negado).toBe('jugada_invalida');
    e = jugar(e, 'loco4', { color: 'cian' });
    expect(e.partida!.castigo).toBe(6);
    expect(e.sucesos.at(-1)).toMatchObject({ tipo: 'juega', castigo: 6 });
    expect(actuar(e, 'C', { tipo: 'jugar', carta: enMano(e, 'C', 'c+2') }).negado).toBe('jugada_invalida');
    e = jugar(e, 'loco4', { color: 'lima' });
    expect(e.partida!.castigo).toBe(10);
    expect(turnoDe(e)).toBe('A');
    const antes = manoDe(e, 'A').length;
    e = robar(e);
    expect(manoDe(e, 'A')).toHaveLength(antes + 10);
    expect(e.partida!.castigo).toBe(0);
    expect(turnoDe(e)).toBe('B');
    expect(ultimoSuceso(e)).toMatchObject({ tipo: 'roba', cuantas: 10, porque: 'castigo' });
  });

  it('sin acumular, el siguiente roba al momento y pierde el turno', () => {
    const e = montar({ opciones: { acumular: false }, manos: { A: ['f+2', 'loco4', 'l1'] } });
    for (const [carta, cuantas] of [
      ['f+2', 2],
      ['loco4', 4],
    ] as const) {
      const r = jugar(e, carta, carta === 'loco4' ? { color: 'cian' } : {});
      expect(r.partida!.castigo).toBe(0);
      expect(manoDe(r, 'B')).toHaveLength(2 + cuantas);
      expect(turnoDe(r)).toBe('C');
    }
  });

  it('la última carta gana con cualquier efecto y nadie roba', () => {
    for (const carta of ['f+2', 'fs', 'fv', 'loco', 'loco4']) {
      for (const acumular of [true, false]) {
        const e = montar({ opciones: { acumular }, manos: { A: [carta] } });
        // El 8 loco final no necesita color.
        const r = jugar(e, carta, carta === 'loco4' ? { color: 'cian' } : {});
        expect(r.partida).toMatchObject({ fase: 'finPartida', turno: null, castigo: 0, ganadores: ['A'] });
        expect(manoDe(r, 'B')).toHaveLength(2);
        expect(r.marcador).toEqual({ A: 1 });
        expect(ultimoSuceso(r)).toMatchObject({ tipo: 'gana', por: 'sin_cartas' });
        expect(esLoca(r.privado.descarte.at(-1)!)).toBe(carta.startsWith('loco'));
      }
    }
  });
});

describe('tiempo', () => {
  const opciones = { segundos: 30 } as const;

  it('nunca juega: roba una y pasa, pasado el margen', () => {
    const e = montar({ opciones, manos: { A: ['f1', 'l2'] } });
    expect(pasarTiempo(e, 30_499).partida!.turno!.id).toBe(1);
    const r = pasarTiempo(e, 30_500);
    expect(turnoDe(r)).toBe('B');
    expect(manoDe(r, 'A')).toHaveLength(3);
    expect(r.privado.descarte).toHaveLength(1);
    expect(ultimoSuceso(r)).toMatchObject({ tipo: 'roba', cuantas: 1, porque: 'tiempo' });
  });

  it('con castigo roba el total; si ya había robado, pasa', () => {
    const castigado = pasarTiempo(montar({ opciones, castigo: 6, arriba: 'f+2' }), 30_500);
    expect(manoDe(castigado, 'A')).toHaveLength(8);
    expect(castigado.partida!.castigo).toBe(0);
    expect(turnoDe(castigado)).toBe('B');

    const robo = robar(montar({ opciones, mazo: ['f9'] }), 1_000);
    const r = correrHasta(robo, 31_700);
    expect(turnoDe(r)).toBe('B');
    expect(manoDe(r, 'A')).toHaveLength(3);
    expect(ultimoSuceso(r)).toMatchObject({ tipo: 'pasa', jugadorId: 'A' });
  });

  it('sin límite no vence nada', () => {
    const e = montar();
    expect(pasarTiempo(e, 10_000_000).partida!.turno!.id).toBe(1);
  });
});

describe('mazo agotado', () => {
  it('baraja el descarte menos la de arriba', () => {
    const e = montar({ sobrantes: 'C', debajo: ['l9', 'l3'] });
    const r = robar(e);
    expect(r.privado.descarte.map(nombreDe)).toEqual(['f5']);
    expect(manoDe(r, 'A')).toHaveLength(3);
    expect(r.privado.mazo).toHaveLength(1);
    expect(r.sucesos.map((s) => s.tipo)).toEqual(['baraja', 'roba']);
  });

  it('con menos cartas que el castigo roba las que hay y queda saldado', () => {
    for (const mazo of [['l9'], []]) {
      const r = robar(montar({ sobrantes: 'C', mazo, castigo: 4, arriba: 'loco4' }));
      expect(manoDe(r, 'A')).toHaveLength(2 + mazo.length);
      expect(r.partida).toMatchObject({ castigo: 0, fase: 'turno' });
      expect(turnoDe(r)).toBe('B');
      expect(ultimoSuceso(r)).toMatchObject({ tipo: 'roba', cuantas: mazo.length });
    }
  });

  it('una vuelta entera sin nada que hacer: gana quien tiene menos, con empate', () => {
    let e = montar({ sobrantes: 'C' });
    e = robar(robar(e));
    expect(e.partida!.fase).toBe('turno');
    e = robar(e);
    expect(e.partida).toMatchObject({ fase: 'finPartida', ganadores: ['A', 'B'] });
    expect(e.marcador).toEqual({ A: 1, B: 1 });
    expect(ultimoSuceso(e)).toMatchObject({ tipo: 'gana', por: 'menos_cartas' });
  });

  it('una jugada corta la cuenta', () => {
    let e = montar({ sobrantes: 'C', manos: { A: ['l2', 'c1'], B: ['f1', 'l1'] } });
    e = jugar(robar(e), 'f1');
    expect(e.privado.sinRobar).toBe(0);
    expect(e.partida!.fase).toBe('turno');
  });

  it('en parejas cuenta la suma de las dos manos', () => {
    // A tiene una sola, pero su pareja (B) las sobrantes: gana la otra pareja.
    let e = montar({
      jugadores: ['A', 'C', 'B', 'D'],
      opciones: { parejas: true },
      manos: { A: ['c1'], B: [], C: ['c2', 'c3'], D: ['c4', 'c6'] },
      sobrantes: 'B',
    });
    for (let i = 0; i < 4; i++) e = robar(e);
    expect(e.partida!.ganadores).toEqual(['C', 'D']);
  });
});

describe('parejas y salidas', () => {
  it('basta con que uno se quede sin cartas: ganan y suman los dos', () => {
    const e = montar({ jugadores: ['A', 'C', 'B', 'D'], opciones: { parejas: true }, manos: { A: ['f1'] } });
    const r = jugar(e, 'f1');
    expect(r.partida!.ganadores).toEqual(['A', 'B']);
    expect(r.marcador).toEqual({ A: 1, B: 1 });
  });

  const salir = (e: EstadoOcho, jugadorId: string, tipo: 'salir' | 'expulsar' = 'salir') => {
    const r = aplicar(e, { tipo, jugadorId }, contexto(0, semilla(2)));
    expect(r.negado).toBeNull();
    return r.estado;
  };

  it('quien sale con un castigo encima: sus cartas al mazo, sin castigo, sigue el siguiente', () => {
    const e = montar({ castigo: 4, arriba: 'loco4', turno: 'B' });
    for (const tipo of ['salir', 'expulsar'] as const) {
      const r = salir(e, 'B', tipo);
      comprobarCartas(r);
      expect(r.partida).toMatchObject({ castigo: 0, puestos: ['A', 'C'] });
      expect(turnoDe(r)).toBe('C');
      expect(r.privado.mazo).toHaveLength(e.privado.mazo.length + 2);
      expect(ultimoSuceso(r)).toMatchObject({ tipo: 'salio', apodo: 'Apodo B' });
    }
    // Con el sentido al revés, el siguiente es el anterior.
    e.partida!.sentido = -1;
    expect(turnoDe(salir(e, 'B'))).toBe('A');
  });

  it('si sale otro, el turno y el castigo siguen', () => {
    const r = salir(montar({ castigo: 2, arriba: 'f+2' }), 'B');
    expect(r.partida!.castigo).toBe(2);
    expect(turnoDe(r)).toBe('A');
  });

  it('con menos de dos, o en parejas, la partida se detiene y queda el marcador', () => {
    for (const e of [
      montar({ jugadores: ['A', 'B'] }),
      montar({ jugadores: ['A', 'B', 'C', 'D'], opciones: { parejas: true } }),
    ]) {
      e.marcador = { A: 2, B: 1 };
      const r = salir(e, 'B');
      expect(r.partida).toBeNull();
      expect(r.privado.manos).toEqual({});
      expect(r.marcador).toEqual({ A: 2 });
      expect(ultimoSuceso(r)).toMatchObject({ tipo: 'partida_detenida' });
    }
  });

  it('el marcador se conserva en la siguiente partida', () => {
    const fin = jugar(montar({ manos: { A: ['f1'] } }), 'f1');
    const otra = iniciar(fin).estado;
    expect(otra.marcador).toEqual({ A: 1 });
    expect(otra.partida).toMatchObject({ fase: 'turno', ventanas: [], ganadores: [], sentido: 1 });
  });
});
