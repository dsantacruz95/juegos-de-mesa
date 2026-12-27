// Simulación de anfitrión y clientes sobre la red en memoria, con tiempo simulado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { LETRAS } from '../src/juegos/zas/motor';
import { crearAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/sala/anfitrion';
import { ESPERA_MS, GUARDAR_MS } from '../src/sala/nucleo/juego';
import { Cliente, type OpcionesCliente } from '../src/sala/cliente';
import { normalizarCodigo } from '../src/sala/codigo';
import { RelojRemoto } from '../src/sala/reloj';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Enlace, Transport } from '../src/sala/transporte/tipos';
import { semilla } from './apoyo';

const CLAVE = 'clave-muy-secreta-917';

let red: RedMemoria;
let recibidos: string[];
let anfitriones: Anfitrion[];
let clientes: Cliente[];

beforeEach(() => {
  vi.useFakeTimers();
  const azar = semilla(7);
  red = new RedMemoria({ retraso: () => 5 + Math.floor(azar() * 75), duplicar: () => azar() < 0.1 });
  recibidos = [];
  anfitriones = [];
  clientes = [];
});

afterEach(() => {
  for (const cliente of clientes) cliente.salir();
  for (const anfitrion of anfitriones) anfitrion.cerrar();
  vi.useRealTimers();
});

const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);

async function sala(extra: Partial<OpcionesAnfitrion> = {}): Promise<Anfitrion> {
  const anfitrion = await crearAnfitrion({
    transport: red.transporte(),
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Sala de prueba',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(11),
    ...extra,
  });
  anfitriones.push(anfitrion);
  return anfitrion;
}

/** Apunta todo lo que llega al cliente, para revisar que no haya secretos. */
function espiar(transport: Transport): Transport {
  return {
    abrir: (codigo) => transport.abrir(codigo),
    unirse: async (codigo, corte) => {
      const enlace = await transport.unirse(codigo, corte);
      return {
        identidad: enlace.identidad,
        enviar: (t) => enlace.enviar(t),
        cerrar: () => enlace.cerrar(),
        alCerrar: (f) => enlace.alCerrar(f),
        alRecibir: (f) =>
          enlace.alRecibir((texto) => {
            recibidos.push(texto);
            f(texto);
          }),
      };
    },
  };
}

function entrar(anfitrion: Anfitrion, apodo: string, extra: Partial<OpcionesCliente> = {}) {
  const transporte = red.transporte();
  const cliente = new Cliente({
    transport: espiar(transporte),
    codigo: anfitrion.codigo,
    apodo,
    ahora: Date.now,
    ...extra,
  });
  clientes.push(cliente);
  return Object.assign(cliente, { equipo: transporte });
}

async function dentro(anfitrion: Anfitrion, apodo: string, extra: Partial<OpcionesCliente> = {}) {
  const cliente = entrar(anfitrion, apodo, extra);
  await pasar();
  expect(cliente.vista().situacion).toBe('dentro');
  return cliente;
}

/** Enlace sin cliente, para mandar mensajes a mano. */
async function crudo(anfitrion: Anfitrion, identidad?: string) {
  const mensajes: any[] = [];
  const estado = { cerrado: false };
  const promesa = red
    .transporte(identidad)
    .unirse(anfitrion.codigo, new AbortController().signal)
    .then((enlace) => {
      enlace.alRecibir((t) => mensajes.push(JSON.parse(t)));
      enlace.alCerrar(() => (estado.cerrado = true));
      return enlace;
    });
  await pasar(100);
  const enlace: Enlace = await promesa;
  return {
    mensajes,
    estado,
    enviar: async (m: unknown) => {
      enlace.enviar(typeof m === 'string' ? m : JSON.stringify(m));
      await pasar(200);
    },
    ultimo: () => mensajes.at(-1),
  };
}

const hola = (extra: object = {}) => ({ tipo: 'hola', v: 2, apodo: 'Beto', secreto: 'a'.repeat(32), ...extra });
const apodos = (a: Anfitrion) => a.estado().jugadores.map((j) => j.apodo);
const jugador = (a: Anfitrion, id: string) => a.estado().jugadores.find((j) => j.id === id)!;

/** El que tiene el turno juega; `callados` dejan vencer el suyo. */
async function jugarHastaElFinal(anfitrion: Anfitrion, todos: Cliente[], callados: (id: string) => boolean) {
  let palabras = 0;
  let ultimoTurno = 0;
  for (let i = 0; i < 2_000 && anfitrion.estado().partida?.fase !== 'finPartida'; i++) {
    const p = anfitrion.estado().partida!;
    const turno = p.turno;
    if (turno && turno.id !== ultimoTurno && !callados(turno.jugadorId)) {
      ultimoTurno = turno.id;
      const palabra = `${LETRAS.find((l) => p.letras[l] === null)}x${palabras++}`;
      const cliente = todos.find((c) => c.vista().jugadorId === turno.jugadorId);
      if (turno.jugadorId === anfitrion.anfitrionId) anfitrion.jugar(turno.id, palabra);
      else cliente!.jugar(turno.id, palabra);
    }
    await pasar(300);
  }
}

describe('salas', () => {
  it.each([2, 3, 4, 5, 6, 7, 8])('%i jugadores ven la misma sala y terminan una partida', async (cuantos) => {
    const anfitrion = await sala({ clave: CLAVE });
    const todos = [];
    for (let i = 1; i < cuantos; i++) todos.push(await dentro(anfitrion, `J${i}`, { clave: CLAVE }));
    expect(anfitrion.iniciar()).toBeNull();
    await pasar(3_500);
    const [primero] = anfitrion.estado().partida!.orden;
    await jugarHastaElFinal(anfitrion, todos, (id) => id !== primero);
    await pasar(1_000);

    expect(anfitrion.estado().partida!.fase).toBe('finPartida');
    for (const cliente of todos) expect(cliente.vista().estado).toEqual(anfitrion.estado());
    const difundido = recibidos.join('\n');
    expect(difundido).not.toContain(CLAVE);
    for (const cliente of todos) expect(difundido).not.toContain(cliente.secreto);
  }, 30_000);

  it('el noveno jugador ve "sala llena"', async () => {
    const anfitrion = await sala();
    for (let i = 1; i < 8; i++) await dentro(anfitrion, `J${i}`);
    const noveno = entrar(anfitrion, 'J8');
    await pasar();
    expect(noveno.vista()).toMatchObject({ situacion: 'rechazado', rechazo: { motivo: 'sala_llena' } });
  });

  it('pide otro apodo si está vacío, es largo o ya se usa', async () => {
    const anfitrion = await sala();
    const cliente = entrar(anfitrion, ' ');
    await pasar();
    expect(cliente.vista().rechazo?.motivo).toBe('apodo_invalido');
    cliente.reintentarEntrada({ apodo: 'x'.repeat(17) });
    await pasar();
    expect(cliente.vista().rechazo?.motivo).toBe('apodo_invalido');
    cliente.reintentarEntrada({ apodo: '  ANA\u200b ' });
    await pasar();
    expect(cliente.vista().rechazo?.motivo).toBe('apodo_usado');
    cliente.reintentarEntrada({ apodo: 'Beto\u202e\u0007' });
    await pasar();
    expect(cliente.vista().situacion).toBe('dentro');
    expect(apodos(anfitrion)).toEqual(['Ana', 'Beto']);
  });

  it('valida apodo, título y clave al crear, y repite código ocupado', async () => {
    await expect(sala({ apodo: '' })).rejects.toBe('apodo_invalido');
    await expect(sala({ titulo: 'x'.repeat(31) })).rejects.toBe('titulo_invalido');
    await expect(sala({ clave: 'abc' })).rejects.toBe('clave_invalida');
    const codigos = ['AAAAAA', 'AAAAAA', 'BBBBBB'];
    const generarCodigo = () => codigos.shift()!;
    await sala({ generarCodigo });
    expect((await sala({ generarCodigo })).codigo).toBe('BBBBBB');
    expect(normalizarCodigo(' k7m2qx ')).toBe('K7M2QX');
    expect(normalizarCodigo('K7M2Q0')).toBeNull();
  });

  it('un código inexistente falla y un anfitrión inalcanzable se corta a los 20 s', async () => {
    const perdido = new Cliente({ transport: red.transporte(), codigo: 'ZZZZZZ', apodo: 'x', ahora: Date.now });
    await pasar();
    expect(perdido.vista()).toMatchObject({ situacion: 'terminado', fallo: 'sala_inexistente' });

    const equipo = red.transporte();
    const anfitrion = await sala({ transport: equipo });
    equipo.caer();
    const cliente = entrar(anfitrion, 'Beto');
    await pasar(19_000);
    expect(cliente.vista().situacion).toBe('conectando');
    await pasar(1_500);
    expect(cliente.vista()).toMatchObject({ situacion: 'terminado', fallo: 'sin_conexion' });
  });

  it('el anfitrión sale: todos ven que la sala terminó', async () => {
    const anfitrion = await sala();
    const cliente = await dentro(anfitrion, 'Beto');
    anfitrion.cerrar();
    await pasar();
    expect(cliente.vista()).toMatchObject({ situacion: 'terminado', fin: 'anfitrion_salio' });
  });

  it('si el anfitrión se cae, el cliente reintenta 10 min y deja de esperar', async () => {
    const equipo = red.transporte();
    const anfitrion = await sala({ transport: equipo });
    const cliente = await dentro(anfitrion, 'Beto');
    equipo.caer();
    await pasar(20_000);
    expect(cliente.vista().situacion).toBe('dentro');
    await pasar(7_000);
    expect(cliente.vista().situacion).toBe('reconectando');
    await pasar(ESPERA_MS - 30_000);
    expect(cliente.vista().situacion).toBe('reconectando');
    await pasar(60_000);
    expect(cliente.vista()).toMatchObject({ situacion: 'terminado', fin: 'sin_respuesta' });
  });

  it('una suspensión larga del anfitrión termina la sala y lo explica', async () => {
    const anfitrion = await sala();
    const cliente = await dentro(anfitrion, 'Beto');
    vi.setSystemTime(Date.now() + GUARDAR_MS + 5_000);
    await pasar(1_000);
    expect(anfitrion.vista().terminada).toBe('suspendida');
    expect(cliente.vista().situacion).toBe('terminado');
  });
});

describe('reconexión', () => {
  it('quien se cae vuelve a su asiento con sus puntos', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    const beto = await dentro(anfitrion, 'Beto', { clave: CLAVE });
    const caro = await dentro(anfitrion, 'Caro', { clave: CLAVE });
    anfitrion.iniciar();
    await pasar(3_500);
    const id = beto.vista().jugadorId!;
    beto.equipo.caer();
    await pasar(26_000);
    expect(jugador(anfitrion, id).conectado).toBe(false);
    expect(caro.vista().estado!.jugadores.find((j) => j.id === id)!.conectado).toBe(false);
    beto.equipo.volver();
    await pasar(10_000);
    expect(beto.vista()).toMatchObject({ situacion: 'dentro', jugadorId: id });
    expect(jugador(anfitrion, id).conectado).toBe(true);
    expect(anfitrion.estado().jugadores).toHaveLength(3);
  });

  it('otra pestaña con el mismo secreto toma el asiento, sin pedir clave', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    const vieja = await dentro(anfitrion, 'Beto', { clave: CLAVE });
    const nueva = await dentro(anfitrion, 'otro nombre', { secreto: vieja.secreto });
    expect(nueva.vista().jugadorId).toBe(vieja.vista().jugadorId);
    expect(vieja.vista()).toMatchObject({ situacion: 'terminado', fin: 'abierto_en_otra_pestana' });
    expect(apodos(anfitrion)).toEqual(['Ana', 'Beto']);
  });

  it('en la sala de espera el asiento dura 10 min; en partida se conserva', async () => {
    const anfitrion = await sala();
    const beto = await dentro(anfitrion, 'Beto');
    await dentro(anfitrion, 'Caro');
    beto.equipo.caer();
    await pasar(ESPERA_MS);
    expect(apodos(anfitrion)).toEqual(['Ana', 'Beto', 'Caro']);
    await pasar(60_000);
    expect(apodos(anfitrion)).toEqual(['Ana', 'Caro']);

    const dani = await dentro(anfitrion, 'Dani');
    anfitrion.iniciar();
    dani.equipo.caer();
    await pasar(60_000);
    expect(anfitrion.estado().partida).not.toBeNull();
    expect(apodos(anfitrion)).toContain('Dani');
  });

  it('salir en la espera libera el asiento', async () => {
    const anfitrion = await sala();
    const beto = await dentro(anfitrion, 'Beto');
    beto.salir();
    await pasar();
    expect(apodos(anfitrion)).toEqual(['Ana']);
  });
});

/** Sin duplicados: un canal fiable no repite, y aquí se cuentan los mensajes uno a uno. */
const redSinDuplicados = () => {
  red = new RedMemoria({ retraso: () => 20 });
};

describe('clave, expulsión y entrada', () => {
  beforeEach(redSinDuplicados);

  it('pide la clave, no da datos sin ella y no la filtra', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    const c = await crudo(anfitrion);
    await c.enviar(hola());
    expect(c.mensajes).toEqual([{ tipo: 'rechazo', motivo: 'clave_requerida' }]);
    await c.enviar(hola({ clave: 'mala' }));
    expect(c.ultimo()).toEqual({ tipo: 'rechazo', motivo: 'clave_incorrecta' });
    await c.enviar(hola({ clave: CLAVE.toUpperCase() }));
    expect(c.estado.cerrado).toBe(false);
    await c.enviar(hola({ clave: 'peor' }));
    expect(c.estado.cerrado).toBe(true);
  });

  it('10 fallos repartidos entre enlaces bloquean 60 s también a la clave correcta, no al que reconecta', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    const socio = await dentro(anfitrion, 'Socio', { clave: CLAVE });
    let c = await crudo(anfitrion);
    for (let i = 0; i < 10; i++) {
      // Cada enlace se cierra al tercer fallo: abrir más no da más intentos.
      if (c.estado.cerrado) c = await crudo(anfitrion);
      await c.enviar(hola({ clave: `mala${i}`, secreto: String(i).repeat(32) }));
      expect(c.ultimo().motivo).toBe(i < 9 ? 'clave_incorrecta' : 'clave_bloqueada');
    }
    const nuevo = entrar(anfitrion, 'Beto', { clave: CLAVE });
    await pasar();
    expect(nuevo.vista().rechazo?.motivo).toBe('clave_bloqueada');
    expect(nuevo.vista().rechazo?.esperaMs).toBeGreaterThan(0);
    expect(anfitrion.vista().claveBloqueadaHasta).not.toBeNull();

    socio.equipo.caer();
    await pasar(26_000);
    socio.equipo.volver();
    await pasar(10_000);
    expect(socio.vista().situacion).toBe('dentro');

    await pasar(60_000);
    nuevo.reintentarEntrada({});
    await pasar();
    expect(nuevo.vista().situacion).toBe('dentro');
  });

  it('expulsar libera el asiento e invalida el secreto', async () => {
    const anfitrion = await sala();
    const beto = await dentro(anfitrion, 'Beto');
    anfitrion.expulsar(beto.vista().jugadorId!);
    anfitrion.expulsar(anfitrion.anfitrionId);
    await pasar();
    expect(beto.vista()).toMatchObject({ situacion: 'terminado', fin: 'expulsado' });
    expect(apodos(anfitrion)).toEqual(['Ana']);
    const otra = entrar(anfitrion, 'Beto', { secreto: beto.secreto });
    await pasar();
    expect(otra.vista().rechazo?.motivo).toBe('entrada_cerrada');
  });

  it('con la entrada cerrada no entran asientos nuevos, pero sí reconectan', async () => {
    const anfitrion = await sala();
    const beto = await dentro(anfitrion, 'Beto');
    await dentro(anfitrion, 'Caro');
    anfitrion.iniciar();
    anfitrion.cerrarEntrada(true);
    const nuevo = entrar(anfitrion, 'Dani');
    const vuelta = entrar(anfitrion, 'Beto', { secreto: beto.secreto });
    await pasar();
    expect(nuevo.vista().rechazo?.motivo).toBe('entrada_cerrada');
    expect(vuelta.vista().situacion).toBe('dentro');
    expect(vuelta.vista().estado!.entradaAbierta).toBe(false);
  });
});

describe('mensajes hostiles', () => {
  beforeEach(redSinDuplicados);

  it('nunca toma jugadorId del mensaje ni acepta acciones del anfitrión', async () => {
    const anfitrion = await sala();
    await dentro(anfitrion, 'Caro');
    const c = await crudo(anfitrion);
    await c.enviar(hola());
    anfitrion.iniciar();
    await pasar(3_500);
    let turno = anfitrion.estado().partida!.turno!;
    const miId = c.mensajes.find((m) => m.tipo === 'bienvenida').jugadorId;
    if (turno.jugadorId === miId) {
      anfitrion.expulsar('nadie');
      await c.enviar({ tipo: 'jugar', turnoId: turno.id, palabra: 'Ala' });
      turno = anfitrion.estado().partida!.turno!;
    }
    const antes = JSON.stringify(anfitrion.estado().partida);
    await c.enviar({ tipo: 'jugar', turnoId: turno.id, palabra: 'Bote' });
    expect(c.ultimo()).toMatchObject({ tipo: 'negado', accion: 'jugar', motivo: 'no_es_tu_turno' });
    await c.enviar({ tipo: 'jugar', turnoId: turno.id, palabra: 'Bote', jugadorId: turno.jugadorId });
    await c.enviar({ tipo: 'iniciar' });
    expect(JSON.stringify(anfitrion.estado().partida)).toBe(antes);
    expect(c.estado.cerrado).toBe(false);
    await c.enviar({ tipo: 'expulsar', jugadorId: anfitrion.anfitrionId });
    expect(c.estado.cerrado).toBe(true);
    expect(jugador(anfitrion, miId).conectado).toBe(false);
    expect(anfitrion.estado().jugadores).toHaveLength(3);
  });

  it('cierra al tercer mensaje inválido, sea cual sea la forma', async () => {
    const anfitrion = await sala();
    const c = await crudo(anfitrion);
    await c.enviar(`{"tipo":"hola","relleno":"${'x'.repeat(2_000)}"}`);
    await c.enviar('no es json');
    expect(c.estado.cerrado).toBe(false);
    await c.enviar({ tipo: 'ping', t: 1 });
    expect(c.estado.cerrado).toBe(true);
    expect(anfitrion.estado().jugadores).toHaveLength(1);
  });

  it('avisa de una versión distinta', async () => {
    const anfitrion = await sala();
    const c = await crudo(anfitrion);
    await c.enviar({ tipo: 'hola', v: 3, algo: 'nuevo' });
    expect(c.ultimo()).toEqual({ tipo: 'rechazo', motivo: 'version' });
    expect(c.estado.cerrado).toBe(true);
  });

  it('cierra la inundación, el silencio inicial y los enlaces sin asiento de más', async () => {
    const anfitrion = await sala();
    const inunda = await crudo(anfitrion);
    await inunda.enviar(hola());
    for (let i = 0; i < 60; i++) void inunda.enviar({ tipo: 'ping', t: i });
    await pasar(1_000);
    expect(inunda.estado.cerrado).toBe(true);

    const mudos = [];
    for (let i = 0; i < 7; i++) mudos.push(await crudo(anfitrion));
    await pasar(200);
    expect(mudos.map((m) => m.estado.cerrado)).toEqual([false, false, false, false, false, false, true]);
    await pasar(5_500);
    expect(mudos.every((m) => m.estado.cerrado)).toBe(true);
  });

  it('el cliente ignora basura y cambios atrasados, y reconecta ante un salto', async () => {
    const equipo = red.transporte();
    const anfitrionaje = await equipo.abrir('QQQQQQ');
    const enlaces: Enlace[] = [];
    anfitrionaje.alConectar((e) => enlaces.push(e));
    const cliente = entrar({ codigo: 'QQQQQQ' } as Anfitrion, 'Beto');
    await pasar();
    const plantilla = await sala();
    const { codigo, ubicacion, conClave, enLobby, entradaAbierta, anfitrionId } = plantilla.estado();
    const deSala = (titulo: string) => ({ codigo, titulo, ubicacion, conClave, enLobby, entradaAbierta, anfitrionId });
    const enviar = async (m: unknown) => {
      enlaces.at(-1)!.enviar(JSON.stringify(m));
      await pasar(200);
    };
    await enviar({ tipo: 'bienvenida', jugadorId: 'x', seq: 5, estado: { ...plantilla.estado(), titulo: 'cinco' } });
    await enviar({ tipo: 'cambio', seq: 4, sala: deSala('cuatro') });
    await enviar({ tipo: 'cambio', seq: 6, sala: deSala('seis'), clave: 'x' });
    expect(cliente.vista().estado!.titulo).toBe('cinco');
    await enviar({ tipo: 'cambio', seq: 6, sala: deSala('seis') });
    expect(cliente.vista().estado!.titulo).toBe('seis');
    await enviar({ tipo: 'cambio', seq: 8, sala: deSala('ocho') });
    expect(cliente.vista().situacion).toBe('reconectando');
    await pasar(1_000);
    expect(enlaces).toHaveLength(2);
    await enviar({ tipo: 'bienvenida', jugadorId: 'x', seq: 8, estado: { ...plantilla.estado(), titulo: 'ocho' } });
    expect(cliente.vista()).toMatchObject({ situacion: 'dentro', estado: { titulo: 'ocho' } });
  });
});

describe('identidad', () => {
  beforeEach(redSinDuplicados);

  it('tres fallos bloquean la identidad aunque abra otro enlace', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    let c = await crudo(anfitrion, 'pesado');
    for (let i = 0; i < 3; i++) await c.enviar(hola({ clave: 'mala' }));
    expect(c.estado.cerrado).toBe(true);
    c = await crudo(anfitrion, 'pesado');
    await c.enviar(hola({ clave: CLAVE }));
    expect(c.ultimo()).toMatchObject({ motivo: 'clave_bloqueada' });
    const otro = await crudo(anfitrion, 'otro');
    await otro.enviar(hola({ clave: CLAVE }));
    expect(otro.ultimo().tipo).toBe('bienvenida');
    await pasar(60_000);
    c = await crudo(anfitrion, 'pesado');
    await c.enviar(hola({ clave: CLAVE, secreto: 'b'.repeat(32), apodo: 'Caro' }));
    expect(c.ultimo().tipo).toBe('bienvenida');
  });

  it('una identidad tiene como mucho dos enlaces sin asiento', async () => {
    const anfitrion = await sala();
    const enlaces = [];
    for (let i = 0; i < 3; i++) enlaces.push(await crudo(anfitrion, 'pesado'));
    await pasar(200);
    expect(enlaces.map((e) => e.estado.cerrado)).toEqual([false, false, true]);
  });

  it('el expulsado no vuelve ni con un secreto nuevo desde su identidad', async () => {
    const anfitrion = await sala();
    const beto = await dentro(anfitrion, 'Beto');
    anfitrion.expulsar(beto.vista().jugadorId!);
    await pasar();
    const otra = new Cliente({
      transport: red.transporte(beto.equipo.identidad),
      codigo: anfitrion.codigo,
      apodo: 'Beto',
      ahora: Date.now,
    });
    clientes.push(otra);
    await pasar();
    expect(otra.vista()).toMatchObject({ situacion: 'terminado', fallo: 'vetado' });
  });

  it('con el pulso frenado, los mensajes revisan el reloj: cada hueco corre los límites', async () => {
    const anfitrion = await sala({ pulso: () => () => {} });
    const beto = await dentro(anfitrion, 'Beto');
    anfitrion.iniciar();
    const antes = anfitrion.estado().partida!.limiteFase!;
    await pasar(40_000);
    expect(anfitrion.vista().terminada).toBeNull();
    expect(anfitrion.estado().partida!.limiteFase).toBeGreaterThan(antes);
    expect(anfitrion.estado().partida!.vivos).toHaveLength(2);
    expect(beto.vista().situacion).toBe('dentro');
  });

  it('el reloj se estima con tres ping seguidos al entrar y al volver, y luego cada 10 s', async () => {
    const anfitrion = await sala();
    const cliente = await dentro(anfitrion, 'Beto');
    await pasar(3_000);
    const contar = () => recibidos.filter((t) => t.includes('"pong"')).length;
    expect(contar()).toBe(3);
    await pasar(10_000);
    expect(contar()).toBe(4);
    cliente.alVolver();
    await pasar(3_000);
    expect(contar()).toBe(7);
  });
});

it('el reloj usa la muestra de menor ida y vuelta entre las últimas ocho', () => {
  const reloj = new RelojRemoto();
  expect(reloj.diferencia()).toBe(0);
  reloj.muestra(0, 1_010, 20);
  reloj.muestra(100, 1_400, 500);
  expect(reloj.diferencia()).toBe(1_000);
  for (let i = 0; i < 8; i++) reloj.muestra(0, 2_050, 100);
  expect(reloj.diferencia()).toBe(2_000);
});

describe('topes por identidad y bloqueo vencido', () => {
  const otra = (i: number) => hola({ apodo: `P${i}`, secreto: String(i).repeat(32) });

  it('una identidad no llena la sala, y expulsarla saca todos sus asientos', async () => {
    const anfitrion = await sala();
    for (let i = 1; i <= 4; i++) {
      const c = await crudo(anfitrion, 'una');
      await c.enviar(otra(i));
      expect(c.ultimo().tipo).toBe('bienvenida');
    }
    const quinto = await crudo(anfitrion, 'una');
    await quinto.enviar(otra(5));
    expect(quinto.ultimo()).toMatchObject({ tipo: 'rechazo', motivo: 'muchos_asientos' });
    const ajeno = await crudo(anfitrion);
    await ajeno.enviar(otra(6));
    expect(anfitrion.estado().jugadores).toHaveLength(6);

    anfitrion.expulsar(ajeno.ultimo().estado.jugadores[1].id);
    await pasar();
    expect(apodos(anfitrion)).toEqual(['Ana', 'P6']);
  });

  it('al expulsar, primero veta y después cierra el enlace', async () => {
    const orden: string[] = [];
    const base = red.transporte();
    const anfitrion = await sala({
      transport: {
        unirse: base.unirse,
        abrir: async (codigo) => {
          const real = await base.abrir(codigo);
          return {
            ...real,
            vetar: (identidad) => {
              orden.push('vetar');
              real.vetar(identidad);
            },
            alConectar: (f) =>
              real.alConectar((enlace) => {
                const cerrar = enlace.cerrar.bind(enlace);
                enlace.cerrar = () => {
                  orden.push('cerrar');
                  cerrar();
                };
                f(enlace);
              }),
          };
        },
      },
    });
    const beto = await dentro(anfitrion, 'Beto');
    anfitrion.expulsar(beto.vista().jugadorId!);
    expect(orden.slice(0, 2)).toEqual(['vetar', 'cerrar']);
  });

  it('el aviso de clave bloqueada desaparece al vencer el bloqueo', async () => {
    const anfitrion = await sala({ clave: CLAVE });
    let bloqueada: number | null = null;
    anfitrion.observar((vista) => (bloqueada = vista.claveBloqueadaHasta));
    // El tercer fallo de cada enlace lo cierra: cuatro enlaces dan los diez de la sala.
    for (let enlace = 0, fallos = 0; enlace < 4; enlace++) {
      const c = await crudo(anfitrion);
      for (let i = 0; i < 3 && fallos < 10; i++, fallos++) await c.enviar(hola({ clave: 'mala' }));
    }
    expect(bloqueada).not.toBeNull();
    await pasar(61_000);
    expect(bloqueada).toBeNull();
  });
});
