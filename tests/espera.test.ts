import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { crearAnfitrion as crearBichos } from '../src/juegos/bichos/red/anfitrion';
import { Cliente as ClienteBichos } from '../src/juegos/bichos/red/cliente';
import { crearAnfitrion, LIBERAR_ASIENTO_MS, SILENCIO_MS, type Anfitrion } from '../src/sala/anfitrion';
import { REGRESO_MS } from '../src/sala/nucleo/anfitrion';
import { Cliente } from '../src/sala/cliente';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

const MIN = 60_000;
let red: RedMemoria;
beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-01')); red = new RedMemoria({ retraso: () => 20 }); });
afterEach(() => vi.useRealTimers());
const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);
const base = { titulo: 'Sala', ubicacion: 'PE' as const, enLobby: true, ahora: () => Date.now(), fecha: () => Date.now(), azar: semilla(3) };
const sala = async (jugadores = 2) => {
  const equipo = red.transporte('ana');
  const p = crearAnfitrion({ transport: equipo, categorias: CATEGORIAS, apodo: 'Ana', ...base });
  await pasar();
  const anfitrion = await p;
  const clientes: Cliente[] = [];
  for (const apodo of ['Beto', 'Caro', 'Dani'].slice(0, jugadores - 1)) {
    clientes.push(new Cliente({ transport: red.transporte(apodo), codigo: anfitrion.codigo, apodo, ahora: Date.now }));
    await pasar();
  }
  return { anfitrion, clientes, equipo };
};
const turno = (a: Anfitrion) => a.estado().partida!.turno!;

describe('¡Zas!', () => {
  it('3 min fuera: los demás esperan y el turno sigue con el tiempo que le quedaba', async () => {
    const { anfitrion, clientes } = await sala(3);
    anfitrion.iniciar();
    await pasar(5_000);
    const antes = turno(anfitrion);
    const quedaba = antes.limite - Date.now();
    red.ausentar(anfitrion.codigo, true);
    await pasar(3 * MIN);
    for (const c of clientes) expect(c.vista()).toMatchObject({ situacion: 'reconectando' });
    expect(clientes[0]!.vista().ausenteDesde).toBe(Date.now() - 3 * MIN);
    red.ausentar(anfitrion.codigo, false);
    expect(anfitrion.vista().faltan).toHaveLength(2);
    while (anfitrion.vista().faltan.length) await pasar(100);
    for (const c of clientes) expect(c.vista()).toMatchObject({ situacion: 'dentro', ausenteDesde: null });
    expect(anfitrion.vista().faltan).toHaveLength(0);
    expect(turno(anfitrion).id).toBe(antes.id);
    const queda = turno(anfitrion).limite - Date.now();
    expect(queda).toBeGreaterThan(quedaba - 3_000);
  });
  it('9:59 y 10:01', async () => {
    for (const [ms, situacion] of [[9 * MIN + 59_000, 'reconectando'], [10 * MIN + 5_500, 'terminado']] as const) {
      const { anfitrion, clientes } = await sala();
      anfitrion.iniciar();
      await pasar(4_000);
      red.ausentar(anfitrion.codigo, true);
      await pasar(ms);
      expect(clientes[0]!.vista().situacion).toBe(situacion);
      if (situacion === 'terminado') expect(clientes[0]!.vista()).toMatchObject({ fin: 'sin_respuesta', ausenteDesde: Date.now() - ms });
      red.ausentar(anfitrion.codigo, false);
      const c = situacion === 'terminado' ? new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'Beto', secreto: clientes[0]!.secreto, ahora: Date.now }) : clientes[0]!;
      await pasar(6_000);
      expect(c.vista()).toMatchObject({ situacion: 'dentro', jugadorId: clientes[0]!.vista().jugadorId });
      expect(anfitrion.estado().partida).not.toBeNull();
    }
  });
  it('59:59 y 60:01 de congelamiento', async () => {
    // El reloj salta sin que corra nada: el sistema congeló la pestaña del anfitrión.
    for (const [ms, fin] of [[59 * MIN + 59_000, null], [60 * MIN + 1_000, 'suspendida']] as const) {
      const { anfitrion } = await sala();
      anfitrion.iniciar();
      await pasar(4_000);
      vi.setSystemTime(Date.now() + ms);
      await pasar(500);
      expect(anfitrion.vista().terminada).toBe(fin);
      if (!fin) { await pasar(20 * MIN); expect(anfitrion.vista().faltan).toHaveLength(0); }
    }
  });
  it('pasados 10 min el juego no sigue solo; con «seguir», sí', async () => {
    const { anfitrion } = await sala(3);
    anfitrion.iniciar();
    await pasar(5_000);
    red.ausentar(anfitrion.codigo, true);
    await pasar(20 * MIN);
    red.ausentar(anfitrion.codigo, false);
    const id = turno(anfitrion).id;
    await pasar(5 * MIN);
    expect(turno(anfitrion).id).toBe(id);
    expect(anfitrion.vista().faltan).toHaveLength(2);
    anfitrion.seguir();
    expect(anfitrion.vista().faltan).toHaveLength(0);
  });
  it('una espera sin límite no deja sin límite a las siguientes', async () => {
    const { anfitrion, clientes } = await sala(3);
    anfitrion.iniciar();
    await pasar(5_000);
    red.ausentar(anfitrion.codigo, true);
    await pasar(20 * MIN);
    red.ausentar(anfitrion.codigo, false);
    anfitrion.seguir();
    for (const c of clientes) c.salir();
    const beto = new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'Beto', secreto: clientes[0]!.secreto, ahora: Date.now });
    await pasar();
    red.ausentar(anfitrion.codigo, true);
    beto.salir();
    await pasar(MIN);
    red.ausentar(anfitrion.codigo, false);
    await pasar(REGRESO_MS - 1_000);
    expect(anfitrion.vista().faltan).toHaveLength(1);
    await pasar(2_000);
    expect(anfitrion.vista().faltan).toHaveLength(0);
  });
  it('cerrar a propósito acaba para todos', async () => {
    const { anfitrion, clientes } = await sala();
    anfitrion.cerrar();
    await pasar();
    expect(clientes[0]!.vista()).toMatchObject({ situacion: 'terminado', fin: 'anfitrion_salio' });
  });
  it('sala llena: cede el asiento de quien lleva más de 30 s fuera', async () => {
    const { anfitrion } = await sala(4);
    const entrar = async (apodo: string) => {
      const equipo = red.transporte(apodo);
      const cliente = new Cliente({ transport: equipo, codigo: anfitrion.codigo, apodo, ahora: Date.now });
      await pasar();
      return { equipo, cliente };
    };
    const apodos = () => anfitrion.estado().jugadores.map((j) => j.apodo);
    for (const n of ['E', 'F', 'G']) await entrar(n);
    const h = await entrar('H');
    expect(apodos()).toHaveLength(8);
    h.equipo.caer();
    // Primero hay que notar el silencio; desde ahí corren los 30 s.
    await pasar(SILENCIO_MS + 1_000);
    expect((await entrar('I')).cliente.vista().rechazo?.motivo).toBe('sala_llena');
    await pasar(LIBERAR_ASIENTO_MS);
    expect((await entrar('J')).cliente.vista().situacion).toBe('dentro');
    expect(apodos()).toContain('J');
    expect(apodos()).not.toContain('H');
  });
});

describe('BICHOS', () => {
  it('3 min fuera: el límite se corre y nadie pierde cartas', async () => {
    const p = crearBichos({ transport: red.transporte('ana'), apodo: 'Ana', segundos: 30, ...base });
    await pasar();
    const anfitrion = await p;
    const beto = new ClienteBichos({ transport: red.transporte('beto'), codigo: anfitrion.codigo, apodo: 'Beto', ahora: Date.now });
    await pasar();
    anfitrion.iniciar();
    await pasar(10_000);
    const antes = anfitrion.estado();
    const mano = beto.vista().estado!.mano;
    red.ausentar(anfitrion.codigo, true);
    await pasar(3 * MIN);
    red.ausentar(anfitrion.codigo, false);
    while (anfitrion.vista().faltan.length) await pasar(100);
    const ahora = anfitrion.estado();
    expect(ahora.partida!.turno!.id).toBe(antes.partida!.turno!.id);
    expect(ahora.partida!.turno!.limite! - Date.now()).toBeGreaterThan(17_000);
    expect(beto.vista().estado!.mano).toEqual(mano);
    expect(beto.vista().situacion).toBe('dentro');
  });
});

it('anfitrión congelado con la conexión abierta: los demás lo saben a los 30 s (CR4)', async () => {
  const { anfitrion } = await sala();
  let mudo = false;
  const real = red.transporte('Caro');
  const cliente = new Cliente({
    codigo: anfitrion.codigo,
    apodo: 'Caro',
    ahora: Date.now,
    transport: {
      abrir: (codigo) => real.abrir(codigo),
      unirse: async (codigo, corte) => {
        const enlace = await real.unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          enviar: (texto) => mudo || enlace.enviar(texto),
          alRecibir: (f) => enlace.alRecibir((texto) => mudo || f(texto)),
          alCerrar: (f) => enlace.alCerrar(f),
          cerrar: () => enlace.cerrar(),
        };
      },
    },
  });
  await pasar();
  mudo = true;
  await pasar(30_000);
  expect(cliente.vista()).toMatchObject({ situacion: 'reconectando', ausenteDesde: expect.any(Number) });
  cliente.salir();
});

it('quien dirige sin jugar: también se le espera y vuelve a esperar a los demás (CR8)', async () => {
  const p = crearBichos({ transport: red.transporte('tele'), segundos: 30, ...base, apodo: null });
  await pasar();
  const anfitrion = await p;
  const clientes = [];
  for (const apodo of ['Beto', 'Caro']) {
    clientes.push(new ClienteBichos({ transport: red.transporte(apodo), codigo: anfitrion.codigo, apodo, ahora: Date.now }));
    await pasar();
  }
  anfitrion.iniciar();
  await pasar(2_000);
  const turno = anfitrion.estado().partida!.turno!;
  red.ausentar(anfitrion.codigo, true);
  await pasar(3 * MIN);
  for (const c of clientes) expect(c.vista().ausenteDesde).not.toBeNull();
  red.ausentar(anfitrion.codigo, false);
  expect(anfitrion.vista().faltan).toHaveLength(2);
  while (anfitrion.vista().faltan.length) await pasar(100);
  expect(anfitrion.estado().partida!.turno!.id).toBe(turno.id);
  for (const c of clientes) expect(c.vista()).toMatchObject({ situacion: 'dentro', ausenteDesde: null });
});
