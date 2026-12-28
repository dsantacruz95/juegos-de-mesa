// Lo que pasa en una sala de BICHOS: tablero, mirar, llegar tarde, reconectar y entradas hostiles.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CartaId } from '../src/juegos/bichos/motor';
import type { Anfitrion, OpcionesAnfitrion } from '../src/juegos/bichos/red/anfitrion';
import type { OpcionesCliente } from '../src/juegos/bichos/red/cliente';
import { MensajeAnfitrion, MensajeDeAsiento, VERSION } from '../src/juegos/bichos/red/mensajes';
import { MAX_HACIA_ANFITRION } from '../src/sala/nucleo/mensajes';
import { RedMemoria, type OpcionesRed } from '../src/sala/transporte/memoria';
import {
  abrir,
  enMano,
  invitar,
  montar,
  motorDe,
  organoDe,
  vistaDe,
  type Invitado,
  type Montaje,
} from './bichos-apoyo';

let red: RedMemoria;
let salas: Anfitrion[];
let clientes: Invitado[];

const nuevaRed = (opciones: OpcionesRed = {}) => (red = new RedMemoria({ retraso: () => 20, ...opciones }));

beforeEach(() => {
  vi.useFakeTimers();
  nuevaRed();
  salas = [];
  clientes = [];
});

afterEach(() => {
  for (const cliente of clientes) cliente.salir();
  for (const sala of salas) sala.cerrar();
  vi.useRealTimers();
});

const pasar = (ms = 300) => vi.advanceTimersByTimeAsync(ms);

async function sala(extra: Partial<OpcionesAnfitrion> = {}): Promise<Anfitrion> {
  const anfitrion = await abrir(red, extra);
  salas.push(anfitrion);
  return anfitrion;
}

async function entrar(a: Anfitrion, apodo: string, extra: Partial<OpcionesCliente> = {}, equipo = red.transporte()) {
  const cliente = invitar(red, a.codigo, apodo, extra, equipo);
  clientes.push(cliente);
  await pasar();
  return cliente;
}

async function sentados(a: Anfitrion, ...apodos: string[]) {
  const lista: Invitado[] = [];
  for (const apodo of apodos) lista.push(await entrar(a, apodo));
  return lista;
}

const idDe = (c: Invitado) => c.vista().jugadorId!;
const estado = (c: Invitado) => c.vista().estado!;
const alDia = (a: Anfitrion, ...lista: Invitado[]) => {
  for (const c of lista) expect(estado(c)).toEqual(vistaDe(a, c.vista().jugadorId));
};

/** Cambia la mesa por una preparada, con los mismos jugadores y sin reloj. */
async function preparar(a: Anfitrion, montaje: (ids: string[]) => Omit<Montaje, 'jugadores' | 'segundos'>) {
  const antes = motorDe(a);
  const ids = antes.partida!.puestos.map((p) => p.id);
  const montado = montar({ ...montaje(ids), jugadores: ids, segundos: null });
  Object.assign(antes, {
    partida: montado.partida,
    privado: { ...antes.privado, ...montado.privado, siguienteId: 1000, revisado: antes.privado.revisado },
    version: antes.version + 1,
  });
  await pasar();
  return motorDe(a);
}

describe('tablero, asientos y quien mira', () => {
  it('el tablero no ocupa asiento, caben 6 y el séptimo solo puede mirar', async () => {
    const tablero = await sala();
    expect(tablero.estado()).toMatchObject({ jugadores: [], mano: null, segundos: null, partida: null });
    const seis = await sentados(tablero, 'A', 'B', 'C', 'D', 'E', 'F');
    const septimo = await entrar(tablero, 'G');
    expect(septimo.vista().rechazo?.motivo).toBe('sala_llena');
    septimo.reintentarEntrada({ mirar: true });
    await pasar();
    // El rechazo cierra el enlace, así que volver a intentar abre otro.
    expect(septimo.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });

    expect(tablero.iniciar()).toBeNull();
    await pasar();
    expect(tablero.estado().partida!.puestos.map((p) => p.cartas)).toEqual([3, 3, 3, 3, 3, 3]);
    expect(tablero.estado().mano).toBeNull();
    expect(estado(septimo).mano).toBeNull();
    for (const c of seis) expect(estado(c).mano).toHaveLength(3);
    alDia(tablero, ...seis, septimo);

    tablero.expulsar(idDe(seis[0]!));
    await pasar();
    expect(seis[0]!.vista()).toMatchObject({ situacion: 'terminado', fin: 'expulsado' });
    expect(tablero.estado().partida!.puestos).toHaveLength(5);
    alDia(tablero, ...seis.slice(1), septimo);
  });

  it('cuatro miran a la vez, con o sin apodo', async () => {
    const tablero = await sala();
    for (const apodo of ['', 'Zoe', '', 'Zoe']) {
      const c = await entrar(tablero, apodo, { mirar: true });
      expect(c.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    }
    expect(tablero.estado().jugadores).toEqual([]);
    const quinto = await entrar(tablero, '', { mirar: true });
    expect(quinto.vista().rechazo?.motivo).toBe('sin_lugar_para_mirar');
  });

  it('el anfitrión que juega ve su mano y no la ajena', async () => {
    const ana = await sala({ apodo: 'Ana' });
    const [beto] = await sentados(ana, 'Beto');
    ana.iniciar();
    await pasar();
    expect(ana.estado().mano).toHaveLength(3);
    expect(ana.estado().mano).not.toEqual(estado(beto!).mano);
    const turno = ana.estado().partida!.turno!;
    if (turno.jugadorId === ana.anfitrionId) expect(ana.descartar(turno.id, [ana.estado().mano![0]!])).toBeNull();
    else beto!.descartar(turno.id, [estado(beto!).mano![0]!]);
    await pasar();
    expect(ana.estado().partida!.turno!.id).not.toBe(turno.id);
    alDia(ana, beto!);
  });

  it('llegar con la partida empezada: se espera sin mano y se juega la siguiente', async () => {
    const tablero = await sala();
    const [ana, beto] = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await pasar();
    const tarde = await entrar(tablero, 'Caro');
    const miron = await entrar(tablero, '', { mirar: true });
    miron.sentarse('Dani');
    await pasar();
    for (const c of [tarde, miron]) {
      expect(idDe(c)).toEqual(expect.any(String));
      expect(estado(c).mano).toBeNull();
      expect(estado(c).partida!.puestos.map((p) => p.id)).not.toContain(idDe(c));
      expect(estado(c).jugadores.map((j) => j.id)).toContain(idDe(c));
    }
    alDia(tablero, ana!, beto!, tarde, miron);

    await preparar(tablero, ([a]) => ({
      cuerpos: { [a!]: [['Ov'], ['Oa'], ['Oy']] },
      manos: { [a!]: ['Or'] },
      turno: a,
    }));
    const primero = tablero.estado().partida!.puestos[0]!.id;
    const quien = [ana!, beto!].find((c) => idDe(c) === primero)!;
    quien.jugar(estado(quien).partida!.turno!.id, estado(quien).mano![0]!);
    await pasar();
    expect(tablero.estado().partida!.fase).toBe('finPartida');
    expect(tablero.iniciar()).toBeNull();
    await pasar();
    for (const c of [tarde, miron]) expect(estado(c).mano).toHaveLength(3);
    alDia(tablero, ana!, beto!, tarde, miron);
  });

  it('quien recarga recupera asiento, mano, cuerpo y turno', async () => {
    const tablero = await sala();
    const [ana, beto] = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await preparar(tablero, ([a, b]) => ({ cuerpos: { [a!]: [['Or', 'Bv']] }, manos: { [a!]: ['Ov', 'Ma'], [b!]: ['Oa'] } }));
    const antes = structuredClone(estado(ana!));
    const vuelta = await entrar(tablero, 'da igual', {}, ana!.equipo);
    expect(ana!.vista()).toMatchObject({ situacion: 'terminado', fin: 'abierto_en_otra_pestana' });
    expect(idDe(vuelta)).toBe(antes.partida!.puestos[0]!.id);
    expect(estado(vuelta)).toEqual(antes);
    alDia(tablero, vuelta, beto!);
  });

  it('al terminar, quien se fue sigue en la mesa y en los ganadores, y su apodo en el registro', async () => {
    const tablero = await sala();
    const lista = await sentados(tablero, 'Ana', 'Beto', 'Caro');
    const miron = await entrar(tablero, '', { mirar: true });
    tablero.iniciar();
    await preparar(tablero, ([a]) => ({ cuerpos: { [a!]: [['Ov'], ['Oa'], ['Oy']] }, manos: { [a!]: ['Or'] } }));
    const gana = lista[0]!;
    const id = idDe(gana);
    expect(tablero.estado().partida!.turno!.jugadorId).toBe(id);
    gana.jugar(estado(gana).partida!.turno!.id, enMano(motorDe(tablero), id, 'Or'));
    await pasar();
    gana.salir();
    await pasar();
    const vista = tablero.estado();
    expect(vista.jugadores.map((j) => j.apodo)).toEqual(['Beto', 'Caro']);
    expect(vista.partida).toMatchObject({ fase: 'finPartida', ganadores: [id] });
    expect(vista.partida!.puestos[0]!.id).toBe(id);
    expect(vista.sucesos.at(-1)).toMatchObject({ tipo: 'salio', apodo: 'Ana' });
    for (const c of [...lista.slice(1), miron]) expect(c.vista().situacion).toBe('dentro');
    alDia(tablero, ...lista.slice(1), miron);
  });

  it('si queda uno, la partida se detiene para todos', async () => {
    const tablero = await sala();
    const [ana, beto] = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await pasar();
    beto!.salir();
    await pasar();
    expect(estado(ana!)).toMatchObject({ partida: null, mano: null });
    expect(estado(ana!).sucesos.at(-1)).toMatchObject({ tipo: 'partida_detenida' });
    alDia(tablero, ana!);
  });
});

describe('turnos por la red', () => {
  it('mensajes duplicados o atrasados no se aplican dos veces', async () => {
    nuevaRed({ duplicar: () => true });
    const tablero = await sala();
    const [ana, beto] = await sentados(tablero, 'Ana', 'Beto');
    const negados: string[] = [];
    for (const c of [ana!, beto!]) c.alNegado((accion, motivo) => negados.push(`${accion}:${motivo}`));
    tablero.iniciar();
    await pasar();
    const turno = tablero.estado().partida!.turno!;
    const [quien, otro] = idDe(ana!) === turno.jugadorId ? [ana!, beto!] : [beto!, ana!];
    const carta = estado(quien).mano![0]!;
    quien.descartar(turno.id, [carta]);
    await pasar();
    expect(negados).toContain('descartar:no_es_tu_turno');
    expect(tablero.estado().partida!.descarte.total).toBe(1);
    const version = motorDe(tablero).version;
    quien.jugar(turno.id, carta);
    otro.jugar(turno.id, estado(otro).mano![0]!);
    otro.jugar(estado(otro).partida!.turno!.id, 67 as CartaId);
    await pasar();
    expect(motorDe(tablero).version).toBe(version);
    expect(negados).toContain('jugar:no_tienes_esa_carta');
    alDia(tablero, ana!, beto!);
  });

  it('al agotarse el tiempo se descarta y pasa, y todos se enteran', async () => {
    const tablero = await sala({ segundos: 30 });
    const lista = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await pasar();
    const turno = tablero.estado().partida!.turno!;
    await pasar(31_000);
    for (const c of lista) {
      expect(estado(c).partida!.turno!.id).not.toBe(turno.id);
      expect(estado(c).sucesos.at(-1)).toMatchObject({ tipo: 'tiempo', jugadorId: turno.jugadorId });
      expect(estado(c).mano).toHaveLength(3);
    }
    alDia(tablero, ...lista);
  });

  it('si el anfitrión se queda sin red, el tiempo se detiene y sigue donde estaba', async () => {
    const equipo = red.transporte();
    const tablero = await sala({ segundos: 30, transport: equipo });
    await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await pasar(10_000);
    const { turno } = motorDe(tablero).partida!;
    const quedaba = turno!.limite! - Date.now();
    red.cambiarSenal(tablero.codigo, false);
    await pasar(90_000);
    // El reloj de la sala se ve quieto: lo que queda no cambia.
    expect(motorDe(tablero).partida!.turno!.id).toBe(turno!.id);
    expect(Math.abs(motorDe(tablero).partida!.turno!.limite! - tablero.tiempoAnfitrion() - quedaba)).toBeLessThan(600);
    red.cambiarSenal(tablero.codigo, true);
    await pasar(1_000);
    const despues = motorDe(tablero).partida!.turno!;
    expect(despues.id).toBe(turno!.id);
    expect(Math.abs(despues.limite! - turno!.limite! - 90_000)).toBeLessThan(600);
    await pasar(22_000);
    expect(motorDe(tablero).partida!.turno!.id).not.toBe(turno!.id);
  });

  it('quien dirige no juega ni descarta sin señal: se perdería si otro toma el mando', async () => {
    const tablero = await sala({ segundos: 30, apodo: 'Ana' });
    await sentados(tablero, 'Beto');
    tablero.iniciar();
    await pasar();
    red.cambiarSenal(tablero.codigo, false);
    const { turno } = motorDe(tablero).partida!;
    const mano = [...motorDe(tablero).privado.manos[tablero.anfitrionId]!] as number[] as CartaId[];
    expect(tablero.descartar(turno!.id, [mano[0]!])).toBe('sin_senal');
    expect(tablero.jugar(turno!.id, mano[0]!)).toBe('sin_senal');
    expect(motorDe(tablero).privado.manos[tablero.anfitrionId]).toEqual(mano);
    red.cambiarSenal(tablero.codigo, true);
    await pasar(500);
    expect(tablero.descartar(turno!.id, [mano[0]!])).not.toBe('sin_senal');
  });

  it('un turno que empieza sin red no gana el tiempo de antes de empezar', async () => {
    const tablero = await sala({ segundos: 30, apodo: 'Ana' });
    await sentados(tablero, 'Beto', 'Caro');
    tablero.iniciar();
    await pasar();
    red.cambiarSenal(tablero.codigo, false);
    await pasar(20_000);
    // Salir en su turno lo pasa al siguiente.
    const { turno } = motorDe(tablero).partida!;
    const deTurno = turno!.jugadorId;
    if (deTurno === tablero.anfitrionId) tablero.descartar(turno!.id, [motorDe(tablero).privado.manos[deTurno]![0]! as number as CartaId]);
    else tablero.expulsar(deTurno);
    const nuevo = motorDe(tablero).partida!.turno!;
    expect(nuevo.id).not.toBe(turno!.id);
    await pasar(10_000);
    red.cambiarSenal(tablero.codigo, true);
    await pasar(500);
    expect(Math.abs(motorDe(tablero).partida!.turno!.limite! - nuevo.limite! - 10_000)).toBeLessThan(600);
  });

  it('un objetivo que ya no vale se niega sin cambiar nada', async () => {
    const tablero = await sala();
    const lista = await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    await preparar(tablero, ([a, b]) => ({ cuerpos: { [b!]: [['Or', 'Mr', 'Mr']] }, manos: { [a!]: ['Br'] } }));
    const negados: string[] = [];
    const ana = lista[0]!;
    ana.alNegado((_, motivo) => negados.push(motivo));
    const e = motorDe(tablero);
    ana.jugar(e.partida!.turno!.id, enMano(e, idDe(ana), 'Br'), { organo: organoDe(e, idDe(lista[1]!), 'Or') });
    await pasar();
    expect(negados).toEqual(['jugada_invalida']);
    expect(motorDe(tablero).version).toBe(e.version);
  });
});

describe('azar', () => {
  it('sin indicarlo, el mazo se baraja con crypto y no con Math.random', async () => {
    const debil = vi.spyOn(Math, 'random');
    const fuerte = vi.spyOn(crypto, 'getRandomValues');
    const tablero = await sala({ azar: undefined });
    await sentados(tablero, 'Ana', 'Beto');
    fuerte.mockClear();
    tablero.iniciar();
    // Las 67 elecciones del barajado y quién empieza.
    expect(fuerte.mock.calls.length).toBeGreaterThanOrEqual(68);
    expect(debil).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});

describe('entradas hostiles', () => {
  const jugar = { tipo: 'jugar', turnoId: 1, carta: 5 };
  const HOSTILES: [string, unknown][] = [
    ['carta negativa', { ...jugar, carta: -1 }],
    ['carta 102', { ...jugar, carta: 102 }],
    ['carta con decimales', { ...jugar, carta: 1.5 }],
    ['carta como texto', { ...jugar, carta: '5' }],
    ['sin carta', { tipo: 'jugar', turnoId: 1 }],
    ['turno como texto', { ...jugar, turnoId: '1' }],
    ['campo de más', { ...jugar, jugadorId: 'otro' }],
    ['objetivo nulo', { ...jugar, objetivo: null }],
    ['objetivo vacío', { ...jugar, objetivo: {} }],
    ['objetivo doble', { ...jugar, objetivo: { organo: 1, jugador: 'x' } }],
    ['órgano fuera de rango', { ...jugar, objetivo: { organo: 200 } }],
    ['pareja de uno', { ...jugar, objetivo: { organos: [1] } }],
    ['pareja de tres', { ...jugar, objetivo: { organos: [1, 2, 3] } }],
    ['jugador como número', { ...jugar, objetivo: { jugador: 1 } }],
    ['reparto de siete', { ...jugar, objetivo: { reparto: Array(7).fill([1, 2]) } }],
    ['reparto con un trío', { ...jugar, objetivo: { reparto: [[1, 2, 3]] } }],
    ['reparto gigante', { ...jugar, objetivo: { reparto: Array(5_000).fill([1, 2]) } }],
    ['descartar nada', { tipo: 'descartar', turnoId: 1, cartas: [] }],
    ['descartar cuatro', { tipo: 'descartar', turnoId: 1, cartas: [1, 2, 3, 4] }],
    ['descartar repetidas', { tipo: 'descartar', turnoId: 1, cartas: [1, 1] }],
    ['descartar fuera de rango', { tipo: 'descartar', turnoId: 1, cartas: [102] }],
    ['mirar en falso', { tipo: 'hola', v: VERSION, apodo: 'x', mirar: false }],
    ['iniciar por la red', { tipo: 'iniciar' }],
    ['expulsar por la red', { tipo: 'expulsar', jugadorId: 'x' }],
  ];

  it.each(HOSTILES)('el esquema rechaza: %s', (_, mensaje) => {
    expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(false);
  });

  it('un anfitrión no puede mandar un cuerpo que la pantalla no sepa pintar', async () => {
    const tablero = await sala();
    await sentados(tablero, 'Ana', 'Beto');
    tablero.iniciar();
    const con = (cuerpo: number[][]) => {
      const estado = structuredClone(vistaDe(tablero, null));
      estado.partida!.puestos[0]!.cuerpo = cuerpo as CartaId[][];
      return v.safeParse(MensajeAnfitrion, { tipo: 'bienvenida', jugadorId: null, seq: 1, estado }).success;
    };
    // 0 es un órgano rojo; 21, un bicho; 38 y 39, medicinas; 67, un tratamiento.
    for (const bueno of [[], [[0]], [[0, 21]], [[0, 38]], [[0, 38, 39]]]) expect(con(bueno)).toBe(true);
    for (const malo of [[[]], [[67]], [[21]], [[0, 67]], [[0, 5]], [[0, 21, 38]], [[0, 38, 39, 40]]]) expect(con(malo)).toBe(false);
  });

  it('los mensajes legítimos más grandes caben en el tope hacia el anfitrión', () => {
    const reparto = Array.from({ length: 5 }, (_, i) => [60 + i, 50 + i]);
    const grandes = [
      { tipo: 'hola', v: VERSION, apodo: '"'.repeat(64), clave: '"'.repeat(64), mirar: true },
      { tipo: 'jugar', turnoId: Number.MAX_SAFE_INTEGER, carta: 67, objetivo: { reparto } },
      { tipo: 'descartar', turnoId: Number.MAX_SAFE_INTEGER, cartas: [65, 66, 67] },
    ];
    for (const mensaje of grandes) {
      expect(v.safeParse(MensajeDeAsiento, mensaje).success).toBe(true);
      expect(JSON.stringify(mensaje).length).toBeLessThanOrEqual(MAX_HACIA_ANFITRION);
    }
  });

  async function crudo(a: Anfitrion, hola: object) {
    const enlace = await (async () => {
      const promesa = red.transporte().unirse(a.codigo, new AbortController().signal);
      await pasar();
      return promesa;
    })();
    const extremo = { enlace, recibidos: [] as string[], cerrado: false };
    enlace.alRecibir((t) => extremo.recibidos.push(t));
    enlace.alCerrar(() => (extremo.cerrado = true));
    enlace.enviar(JSON.stringify({ tipo: 'hola', v: VERSION, ...hola }));
    await pasar();
    return extremo;
  }

  it.each([
    ['sentado', { apodo: 'Malo' }],
    ['solo mirando', { apodo: '', mirar: true }],
  ])('al tercer mensaje inválido de quien está %s se cierra, sin tocar la partida', async (_, hola) => {
    const tablero = await sala();
    await sentados(tablero, 'Ana', 'Beto');
    const malo = await crudo(tablero, hola);
    tablero.iniciar();
    await pasar();
    const version = motorDe(tablero).version;
    const turnoId = tablero.estado().partida!.turno!.id;
    // Quien mira no puede jugar ni con un mensaje bien formado.
    const textos = hola.apodo
      ? ['{', JSON.stringify(HOSTILES[0]![1]), 'x'.repeat(5_000)]
      : Array<string>(3).fill(JSON.stringify({ tipo: 'descartar', turnoId, cartas: [1] }));
    for (const texto of textos) {
      expect(malo.cerrado).toBe(false);
      malo.enlace.enviar(texto);
      await pasar();
    }
    expect(malo.cerrado).toBe(true);
    // Sentado, su cierre se anota como desconexión; la partida no cambia.
    expect(motorDe(tablero).version).toBe(version + (hola.apodo ? 1 : 0));
    expect(tablero.estado().partida!.turno!.id).toBe(turnoId);
    expect(tablero.estado().partida!.descarte.total).toBe(0);
  });
});
