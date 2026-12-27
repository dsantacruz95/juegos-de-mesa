// Lo del núcleo de salas que ¡Zas! no usa, con un juego de juguete: cada quien tiene una ficha secreta.
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala } from '../src/sala/nucleo/anfitrion';
import { ClienteDeSala, type OpcionesDeCliente } from '../src/sala/nucleo/cliente';
import type { JuegoDeSala } from '../src/sala/nucleo/juego';
import {
  camposDeHola,
  camposDeSala,
  entero,
  Fin,
  id,
  MOTIVOS_RECHAZO,
  numero,
  Ping,
  Pong,
  Salir,
  texto,
  type MotivoRechazo,
} from '../src/sala/nucleo/mensajes';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

interface Jugador {
  id: string;
  apodo: string;
  conectado: boolean;
}

interface Estado {
  jugadores: Jugador[];
  partida: { fase: string; total: number } | null;
  version: number;
  /** Nadie ve la de otro. */
  fichas: Record<string, string>;
  repartidas: number;
}

const jugador = v.strictObject({ id, apodo: texto(64), conectado: v.boolean() });
const publico = {
  jugadores: v.array(jugador),
  partida: v.nullable(v.strictObject({ fase: texto(10), total: entero })),
  ficha: v.nullable(texto(64)),
};
const Vista = v.strictObject({ ...camposDeSala, ...publico });
type Vista = v.InferOutput<typeof Vista>;

const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  jugadores: v.optional(publico.jugadores),
  partida: v.optional(publico.partida),
  ficha: v.optional(publico.ficha),
};
const Cambio = v.strictObject(cambio);
type Cambio = v.InferOutput<typeof Cambio>;

type Juguete = {
  estado: Estado;
  vista: Vista;
  cambio: Cambio;
  accion: { tipo: 'sumar' } | { tipo: 'cambiar' };
  negado: 'sin_partida';
  rechazo: MotivoRechazo;
};

const Hola = v.strictObject({ tipo: v.literal('hola'), v: v.literal(9), ...camposDeHola, mirar: v.optional(v.literal(true)) });

const iguales = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

const juguete: JuegoDeSala<Juguete> = {
  version: 9,
  maxJugadores: 3,
  maxMirando: 3,
  hola: Hola,
  deAsiento: v.variant('tipo', [
    Hola,
    v.strictObject({ tipo: v.literal('sumar') }),
    v.strictObject({ tipo: v.literal('cambiar') }),
    Ping,
    Salir,
  ]),
  deAnfitrion: v.variant('tipo', [
    v.strictObject({ tipo: v.literal('bienvenida'), jugadorId: v.nullable(id), seq: entero, estado: Vista }),
    v.strictObject({ tipo: v.literal('cambio'), seq: entero, ...cambio }),
    v.strictObject({
      tipo: v.literal('rechazo'),
      motivo: v.picklist([...MOTIVOS_RECHAZO, 'sin_lugar_para_mirar']),
      esperaMs: v.optional(numero),
    }),
    v.strictObject({ tipo: v.literal('negado'), accion: v.picklist(['sumar', 'cambiar']), motivo: v.literal('sin_partida') }),
    Pong,
    Fin,
  ]),
  guardado: v.custom<Estado>(() => true),
  // Como BINGO: otro puede seguir dirigiendo, pero solo si lo acepta.
  relevo: (e) => (e.partida ? 'pide' : null),
  crear: () => ({ jugadores: [], partida: null, version: 0, fichas: {}, repartidas: 0 }),
  aplicar(estado, a, { azar }) {
    const e = structuredClone(estado);
    const repartir = (quien: string) => (e.fichas[quien] = `ficha-${++e.repartidas}-${Math.floor(azar() * 1e6)}`);
    const quien = 'jugadorId' in a ? e.jugadores.find((j) => j.id === a.jugadorId) : undefined;
    switch (a.tipo) {
      case 'unir':
        e.jugadores.push({ id: a.jugadorId, apodo: a.apodo, conectado: true });
        repartir(a.jugadorId);
        break;
      case 'conexion':
        quien!.conectado = a.conectado;
        break;
      case 'salir':
      case 'expulsar':
        e.jugadores = e.jugadores.filter((j) => j !== quien);
        break;
      case 'iniciar':
        e.partida = { fase: 'turno', total: 0 };
        break;
      default:
        if (!e.partida) return { estado, negado: 'sin_partida' };
        if (a.tipo === 'sumar') e.partida.total++;
        else repartir(a.jugadorId);
    }
    e.version++;
    return { estado: e, negado: null };
  },
  avanzar: (e) => e,
  vista: (e, sala, para) => ({
    ...sala,
    jugadores: e.jugadores,
    partida: e.partida,
    ficha: para === null ? null : (e.fichas[para] ?? null),
  }),
  diferencia(antes, ahora) {
    const { jugadores, partida, ficha, ...sala } = ahora;
    const { jugadores: j, partida: p, ficha: f, ...salaAntes } = antes;
    const c: Cambio = {};
    if (!iguales(salaAntes, sala)) c.sala = sala;
    if (!iguales(j, jugadores)) c.jugadores = jugadores;
    if (!iguales(p, partida)) c.partida = partida;
    if (f !== ficha) c.ficha = ficha;
    return Object.keys(c).length ? c : null;
  },
  aplicarCambio: (vista, { sala, ...resto }) => ({ ...vista, ...sala, ...resto }),
};

class Anfitrion extends AnfitrionDeSala<Juguete> {
  sumar() {
    return this.jugarLocal({ tipo: 'sumar' });
  }
}

class Cliente extends ClienteDeSala<Juguete> {
  sumar() {
    this.accion({ tipo: 'sumar' });
  }
  cambiarFicha() {
    this.accion({ tipo: 'cambiar' });
  }
}

let red: RedMemoria;
let anfitriones: Anfitrion[];
let clientes: Cliente[];

beforeEach(() => {
  vi.useFakeTimers();
  red = new RedMemoria({ retraso: () => 20 });
  anfitriones = [];
  clientes = [];
});

afterEach(() => {
  for (const cliente of clientes) cliente.salir();
  for (const anfitrion of anfitriones) anfitrion.cerrar();
  vi.useRealTimers();
});

const pasar = (ms = 300) => vi.advanceTimersByTimeAsync(ms);

async function sala(extra: Partial<OpcionesDeSala> = {}): Promise<Anfitrion> {
  const anfitrion = await abrirSala(Anfitrion, juguete, {
    transport: red.transporte(),
    apodo: 'Ana',
    titulo: 'Juguete',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(2),
    ...extra,
  });
  anfitriones.push(anfitrion);
  return anfitrion;
}

/** Cliente que apunta todo el texto que recibe. */
async function entrar(anfitrion: Anfitrion, apodo: string, extra: Partial<OpcionesDeCliente> = {}, identidad?: string) {
  const equipo = red.transporte(identidad);
  const recibidos: string[] = [];
  const cliente = new Cliente(juguete, {
    transport: {
      abrir: equipo.abrir,
      unirse: async (codigo, corte) => {
        const enlace = await equipo.unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          enviar: (t) => enlace.enviar(t),
          cerrar: () => enlace.cerrar(),
          alCerrar: (f) => enlace.alCerrar(f),
          alRecibir: (f) =>
            enlace.alRecibir((t) => {
              recibidos.push(t);
              f(t);
            }),
        };
      },
    },
    codigo: anfitrion.codigo,
    apodo,
    ahora: Date.now,
    ...extra,
  });
  clientes.push(cliente);
  await pasar();
  return Object.assign(cliente, { equipo, recibidos });
}

const mirar = (anfitrion: Anfitrion, extra: Partial<OpcionesDeCliente> = {}, identidad?: string) =>
  entrar(anfitrion, '', { mirar: true, ...extra }, identidad);
const apodos = (a: Anfitrion) => a.estado().jugadores.map((j) => j.apodo);
const ficha = (c: Cliente) => c.vista().estado!.ficha;
const cambios = (recibidos: string[]) => recibidos.filter((t) => t.startsWith('{"tipo":"cambio"'));

describe('una vista por destinatario', () => {
  it('cada quien recibe solo lo suyo, y quien mira solo lo público', async () => {
    const anfitrion = await sala();
    const beto = await entrar(anfitrion, 'Beto');
    const caro = await entrar(anfitrion, 'Caro');
    const mira = await mirar(anfitrion);
    anfitrion.iniciar();
    await pasar();
    beto.cambiarFicha();
    caro.cambiarFicha();
    await pasar();

    const fichas = [anfitrion.estado().ficha!, ficha(beto)!, ficha(caro)!];
    expect(new Set(fichas).size).toBe(3);
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    expect(ficha(mira)).toBeNull();
    expect(apodos(anfitrion)).toEqual(['Ana', 'Beto', 'Caro']);
    for (const [cliente, ajenas] of [
      [beto, [fichas[0], fichas[2]]],
      [caro, [fichas[0], fichas[1]]],
      [mira, fichas],
    ] as const) {
      for (const ajena of ajenas) expect(cliente.recibidos.join('\n')).not.toContain(ajena);
    }
  });

  it('un cambio privado llega solo a su dueño; los demás reciben solo la secuencia', async () => {
    const anfitrion = await sala();
    const beto = await entrar(anfitrion, 'Beto');
    const caro = await entrar(anfitrion, 'Caro');
    const mira = await mirar(anfitrion);
    anfitrion.iniciar();
    await pasar();
    const [antesBeto, antesCaro] = [ficha(beto), ficha(caro)];
    const vistos = [beto, caro, mira].map((c) => c.recibidos.length);

    beto.cambiarFicha();
    await pasar();
    expect(ficha(beto)).not.toBe(antesBeto);
    expect(ficha(caro)).toBe(antesCaro);
    const [deBeto, deCaro, deMira] = [beto, caro, mira].map((c, i) =>
      cambios(c.recibidos.slice(vistos[i])).map((t) => JSON.parse(t)),
    );
    const seq = deBeto![0].seq;
    expect(deBeto).toEqual([{ tipo: 'cambio', seq, ficha: ficha(beto) }]);
    expect(deCaro).toEqual([{ tipo: 'cambio', seq }]);
    expect(deMira).toEqual([{ tipo: 'cambio', seq }]);

    // La secuencia sigue pareja: el siguiente cambio público no obliga a reconectar.
    anfitrion.sumar();
    await pasar();
    for (const cliente of [beto, caro, mira]) {
      expect(cliente.vista()).toMatchObject({ situacion: 'dentro', estado: { partida: { total: 1 } } });
      expect(cliente.recibidos.filter((t) => t.includes('"bienvenida"'))).toHaveLength(1);
    }
  });
});

describe('mirar', () => {
  it('no ocupa asiento, y si intenta jugar se cierra al tercer mensaje', async () => {
    const anfitrion = await sala();
    anfitrion.iniciar();
    const mira = await mirar(anfitrion);
    const bienvenidas = () => mira.recibidos.filter((t) => t.includes('"bienvenida"')).length;
    mira.sumar();
    mira.sumar();
    await pasar(3_000);
    expect(bienvenidas()).toBe(1);
    mira.sumar();
    await pasar(3_000);
    expect(anfitrion.estado().partida!.total).toBe(0);
    // Lo cerró el anfitrión: el cliente volvió y sigue mirando.
    expect(bienvenidas()).toBe(2);
    expect(mira.vista().jugadorId).toBeNull();
  });

  it('dos por identidad y tres por sala; salir libera el lugar y no cuentan como sin asiento', async () => {
    const anfitrion = await sala();
    const uno = await mirar(anfitrion, {}, 'una');
    await mirar(anfitrion, {}, 'una');
    const tercera = await mirar(anfitrion, {}, 'una');
    expect(tercera.vista().rechazo?.motivo).toBe('sin_lugar_para_mirar');
    await mirar(anfitrion);
    const cuarto = await mirar(anfitrion);
    expect(cuarto.vista().rechazo?.motivo).toBe('sin_lugar_para_mirar');
    // Con la sala llena de gente mirando, todavía se puede entrar a jugar.
    for (let i = 0; i < 3; i++) await mirar(anfitrion);
    expect((await entrar(anfitrion, 'Beto', {}, 'una')).vista().situacion).toBe('dentro');

    uno.salir();
    await pasar();
    cuarto.reintentarEntrada({});
    await pasar();
    expect(cuarto.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
  });

  it('pide la clave, respeta la entrada cerrada y al volver sigue mirando', async () => {
    const anfitrion = await sala({ clave: 'clave' });
    const mira = await mirar(anfitrion);
    expect(mira.vista().rechazo?.motivo).toBe('clave_requerida');
    mira.reintentarEntrada({ clave: 'clave' });
    await pasar();
    mira.equipo.caer();
    await pasar(26_000);
    mira.equipo.volver();
    await pasar(10_000);
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    expect(apodos(anfitrion)).toEqual(['Ana']);

    anfitrion.cerrarEntrada(true);
    const tarde = await mirar(anfitrion, { clave: 'clave' });
    expect(tarde.vista().rechazo?.motivo).toBe('entrada_cerrada');

    // Un corte no deja fuera a quien ya miraba.
    mira.equipo.caer();
    await pasar(26_000);
    mira.equipo.volver();
    await pasar(10_000);
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
  });

  it('expulsar saca también a quien mira desde esa identidad, y al cerrar la sala todos se enteran', async () => {
    const anfitrion = await sala();
    const beto = await entrar(anfitrion, 'Beto', {}, 'una');
    const suyo = await mirar(anfitrion, {}, 'una');
    const ajeno = await mirar(anfitrion);
    anfitrion.expulsar(beto.vista().jugadorId!);
    await pasar();
    expect(suyo.vista()).toMatchObject({ situacion: 'terminado', fin: 'expulsado' });
    expect(ajeno.vista().situacion).toBe('dentro');
    anfitrion.cerrar();
    await pasar();
    expect(ajeno.vista()).toMatchObject({ situacion: 'terminado', fin: 'anfitrion_salio' });
  });
});

describe('sentarse', () => {
  it('quien mira pide asiento con otro hola y recibe su ficha', async () => {
    const anfitrion = await sala();
    const mira = await mirar(anfitrion);
    mira.sentarse('Ana');
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'rechazado', rechazo: { motivo: 'apodo_usado' } });
    mira.reintentarEntrada({ apodo: 'Beto' });
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'dentro' });
    expect(mira.vista().jugadorId).not.toBeNull();
    expect(ficha(mira)).not.toBeNull();
    expect(apodos(anfitrion)).toEqual(['Ana', 'Beto']);

    // Sentado ya no cuenta entre quienes miran, y conserva el asiento al volver.
    for (let i = 0; i < 3; i++) expect((await mirar(anfitrion)).vista().situacion).toBe('dentro');
    const suId = mira.vista().jugadorId;
    mira.equipo.caer();
    await pasar(26_000);
    mira.equipo.volver();
    await pasar(10_000);
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: suId });
  });

  it('con la sala llena no se sienta, y puede volver a mirar', async () => {
    const anfitrion = await sala();
    const mira = await mirar(anfitrion);
    await entrar(anfitrion, 'Beto');
    await entrar(anfitrion, 'Caro');
    mira.sentarse('Dani');
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'rechazado', rechazo: { motivo: 'sala_llena' } });
    mira.reintentarEntrada({ mirar: true });
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
  });

  it('si el apodo ya está usado, puede volver a mirar al instante', async () => {
    const anfitrion = await sala();
    const mira = await mirar(anfitrion);
    mira.sentarse('Ana');
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'rechazado', rechazo: { motivo: 'apodo_usado' } });
    mira.reintentarEntrada({ mirar: true });
    await pasar();
    expect(mira.vista()).toMatchObject({ situacion: 'dentro', jugadorId: null });
    expect(apodos(anfitrion)).toEqual(['Ana']);
  });
});

describe('anfitrión sin asiento', () => {
  it('dirige la sala sin ser jugador y solo ve lo público', async () => {
    const anfitrion = await sala({ apodo: null });
    expect(anfitrion.estado()).toMatchObject({ jugadores: [], ficha: null, anfitrionId: anfitrion.anfitrionId });
    const beto = await entrar(anfitrion, 'Beto');
    await entrar(anfitrion, 'Caro');
    await entrar(anfitrion, 'Dani');
    expect((await entrar(anfitrion, 'Eva')).vista().rechazo?.motivo).toBe('sala_llena');
    expect(anfitrion.iniciar()).toBeNull();
    await pasar();
    expect(beto.vista().estado!.partida).toEqual({ fase: 'turno', total: 0 });
    expect(anfitrion.estado().ficha).toBeNull();
    anfitrion.expulsar(beto.vista().jugadorId!);
    await pasar();
    expect(apodos(anfitrion)).toEqual(['Caro', 'Dani']);
  });
});

// BINGO usará `pide`: nadie pasa a dirigir sin aceptarlo.
describe('relevo que se pide', () => {
  it('se ofrece sin tomarse solo, y al aceptar sigue la partida', async () => {
    const anfitrion = await sala();
    const equipo = red.transporte('beto');
    const beto = new Cliente(juguete, {
      transport: equipo,
      codigo: anfitrion.codigo,
      apodo: 'Beto',
      ahora: Date.now,
      dirigir: () => tomarSala(Anfitrion, juguete, anfitrion.codigo, { transport: equipo, ahora: Date.now, fecha: Date.now, azar: semilla(2) }),
    });
    clientes.push(beto);
    await pasar();
    anfitrion.iniciar();
    await pasar();
    const ficha = beto.vista().estado!.ficha;
    red.ausentar(anfitrion.codigo, true);
    await pasar(60_000);
    expect(beto.vista()).toMatchObject({ situacion: 'reconectando', puedeDirigir: true, anfitrion: null });
    await beto.dirigir();
    const nuevo = beto.vista().anfitrion as Anfitrion;
    anfitriones.push(nuevo);
    await pasar();
    expect(nuevo.estado().ficha).toBe(ficha);
    expect(nuevo.estado().partida).toEqual({ fase: 'turno', total: 0 });
  });
});
