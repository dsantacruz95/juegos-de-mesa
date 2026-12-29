import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { crearAnfitrion as crearBichos } from '../src/juegos/bichos/red/anfitrion';
import { Cliente as ClienteBichos } from '../src/juegos/bichos/red/cliente';
import { crearAnfitrion, LIBERAR_ASIENTO_MS, SILENCIO_MS, type Anfitrion } from '../src/sala/anfitrion';
import { REGRESO_MS } from '../src/sala/nucleo/anfitrion';
import { Cliente } from '../src/sala/cliente';
import { anuncioDe } from '../src/sala/publicacion';
import { RedMemoria, type TransporteMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import { Espera } from '../src/ui/Espera';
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
  const clientes: (Cliente & { equipo: TransporteMemoria })[] = [];
  for (const apodo of ['Beto', 'Caro', 'Dani', 'Eva', 'Fer', 'Gabi', 'Hugo'].slice(0, jugadores - 1)) {
    const equipoDe = red.transporte(apodo);
    clientes.push(Object.assign(new Cliente({ transport: equipoDe, codigo: anfitrion.codigo, apodo, ahora: Date.now }), { equipo: equipoDe }));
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
    while (anfitrion.vista().faltan.length) await pasar(50);
    for (const c of clientes) expect(c.vista()).toMatchObject({ situacion: 'dentro', ausenteDesde: null });
    expect(turno(anfitrion).id).toBe(antes.id);
    expect(turno(anfitrion).limite - Date.now()).toBeGreaterThanOrEqual(quedaba - 100);
  });
  it('vuelven de a uno: el turno no pierde nada, ni con votos inválidos, y los relojes se ven quietos', async () => {
    const { anfitrion, clientes } = await sala(4);
    anfitrion.iniciar();
    await pasar(5_000);
    const antes = turno(anfitrion);
    const quedaba = antes.limite - Date.now();
    red.ausentar(anfitrion.codigo, true);
    await pasar(12 * MIN);
    red.ausentar(anfitrion.codigo, false);
    // Quien tiene el turno vuelve al final.
    const enOrden = [...clientes].sort((a) => (a.vista().estado!.partida!.turno!.jugadorId === a.vista().jugadorId ? 1 : -1));
    const vueltos: Cliente[] = [];
    const igual = (queda: number) => expect(Math.abs(queda - quedaba)).toBeLessThan(600);
    for (const c of enOrden) {
      const vuelto = new Cliente({ transport: c.equipo, codigo: anfitrion.codigo, apodo: 'x', ahora: Date.now });
      await pasar(700);
      vueltos.push(vuelto);
      if (vueltos.length === enOrden.length) break;
      for (let i = 0; i < 20; i++) {
        vueltos[0]!.votar(999, true);
        await pasar(1_000);
        expect(turno(anfitrion).id).toBe(antes.id);
        igual(turno(anfitrion).limite - anfitrion.tiempoAnfitrion());
        igual(vuelto.vista().estado!.partida!.turno!.limite - vuelto.tiempoAnfitrion());
      }
    }
    expect(anfitrion.vista().faltan).toHaveLength(0);
    expect(turno(anfitrion).id).toBe(antes.id);
    expect(turno(anfitrion).limite - Date.now()).toBeGreaterThan(quedaba - 700 - 100);
  });

  it('si la sala se corta mientras votan, al volver se espera el voto de quien falta', async () => {
    const { anfitrion, clientes } = await sala(4);
    anfitrion.iniciar();
    await pasar(3_600);
    const de = (id: string) => clientes.find((c) => c.vista().jugadorId === id);
    // La palabra la pone un invitado: así quien dirige también vota.
    if (turno(anfitrion).jugadorId === anfitrion.anfitrionId) {
      anfitrion.jugar(turno(anfitrion).id, 'mesa');
      await pasar(6_000);
    }
    const t = turno(anfitrion);
    de(t.jugadorId)!.jugar(t.id, 'casa');
    await pasar();
    const otros = clientes.filter((c) => c.vista().jugadorId !== t.jugadorId);
    otros[0]!.impugnar(anfitrion.estado().partida!.jugadas.at(-1)!.id);
    await pasar(100);
    const voto = anfitrion.estado().partida!.votacion!.id;
    anfitrion.votar(voto, false);
    for (const c of otros.slice(0, -1)) c.votar(voto, false);
    await pasar(100);
    red.ausentar(anfitrion.codigo, true);
    await pasar(MIN);
    // Vuelven los que ya votaron; el que falta por votar, no.
    otros.at(-1)!.salir();
    red.ausentar(anfitrion.codigo, false);
    await pasar(6_000);
    expect(anfitrion.vista().faltan).toHaveLength(1);
    expect(anfitrion.estado().partida!.votacion?.id).toBe(voto);
  });

  it('la ausencia de quien dirige no les cuesta el asiento a los demás', async () => {
    const { anfitrion, clientes } = await sala(8);
    red.ausentar(anfitrion.codigo, true);
    await pasar(MIN);
    const extra = new Cliente({ transport: red.transporte('Extra'), codigo: anfitrion.codigo, apodo: 'Extra', ahora: Date.now });
    await pasar(12 * MIN);
    expect(anfitrion.estado().jugadores).toHaveLength(8);
    red.ausentar(anfitrion.codigo, false);
    await pasar(1_000);
    // Llega alguien antes que los de siempre: sus asientos no se ceden.
    const otro = new Cliente({ transport: red.transporte('Otro'), codigo: anfitrion.codigo, apodo: 'Otro', ahora: Date.now });
    await pasar(1_000);
    expect(otro.vista().rechazo?.motivo).toBe('sala_llena');
    expect(anfitrion.estado().jugadores).toHaveLength(8);
    const beto = new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'x', ahora: Date.now });
    await pasar();
    expect(beto.vista()).toMatchObject({ situacion: 'dentro', jugadorId: clientes[0]!.vista().jugadorId });
    extra.salir();
  });

  it('en la sala de espera, el anuncio del lobby cuenta solo a los conectados', async () => {
    const { anfitrion, clientes } = await sala(3);
    clientes[0]!.salir();
    const equipo = red.transporte();
    const dani = new Cliente({ transport: equipo, codigo: anfitrion.codigo, apodo: 'Dani', ahora: Date.now });
    await pasar();
    equipo.caer();
    await pasar(SILENCIO_MS + 1_000);
    expect(anfitrion.estado().jugadores).toHaveLength(3);
    expect(anuncioDe(anfitrion.estado())!.jugadores).toBe(2);
    anfitrion.iniciar();
    expect(anuncioDe(anfitrion.estado())!.jugadores).toBe(3);
    dani.salir();
  });

  it('empezar partida deja de esperar a quien no volvió', async () => {
    const { anfitrion } = await sala(3);
    red.ausentar(anfitrion.codigo, true);
    await pasar(12 * MIN);
    red.ausentar(anfitrion.codigo, false);
    new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'x', ahora: Date.now });
    await pasar(1_000);
    expect(anfitrion.vista().faltan).toHaveLength(1);
    anfitrion.iniciar();
    expect(anfitrion.vista().faltan).toHaveLength(0);
    await pasar(5_000);
    const t = turno(anfitrion);
    await pasar(2_000);
    expect(turno(anfitrion).limite).toBe(t.limite);
  });

  it('sin red y con la página viva, la sala vence a la hora y no revive', async () => {
    const { anfitrion } = await sala(3);
    anfitrion.iniciar();
    await pasar(5_000);
    red.ausentar(anfitrion.codigo, true);
    await pasar(59 * MIN);
    expect(anfitrion.vista().terminada).toBeNull();
    await pasar(2 * MIN);
    expect(anfitrion.vista().terminada).toBe('suspendida');
    red.cambiarSenal(anfitrion.codigo, true);
    const beto = new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'x', ahora: Date.now });
    await pasar();
    expect(beto.vista()).toMatchObject({ situacion: 'terminado', fallo: 'sala_inexistente' });
  });

  it('al cerrar, la marca del cierre se deja antes que las despedidas', async () => {
    const orden: string[] = [];
    const equipo = red.transporte('ana');
    const transport: Transport = {
      unirse: equipo.unirse.bind(equipo),
      abrir: async (codigo) => {
        const real = await equipo.abrir(codigo);
        return { ...real, marcarCierre: () => orden.push('marca'), cerrar: () => orden.push('cerrar') };
      },
    };
    const p = crearAnfitrion({ transport, categorias: CATEGORIAS, apodo: 'Ana', ...base });
    await pasar();
    (await p).cerrar();
    expect(orden).toEqual(['marca', 'cerrar']);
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
      const c = situacion === 'terminado' ? new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'Beto', ahora: Date.now }) : clientes[0]!;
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
    const beto = new Cliente({ transport: red.transporte('Beto'), codigo: anfitrion.codigo, apodo: 'Beto', ahora: Date.now });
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

it('BICHOS: mientras falta alguien, el reloj de quien dirige y el de quien volvió no se mueven', async () => {
  const p = crearBichos({ transport: red.transporte('ana'), apodo: 'Ana', segundos: 30, ...base });
  await pasar();
  const anfitrion = await p;
  const [, caro] = await (async () => {
    const lista = [];
    for (const apodo of ['Beto', 'Caro']) {
      lista.push(new ClienteBichos({ transport: red.transporte(apodo), codigo: anfitrion.codigo, apodo, ahora: Date.now }));
      await pasar();
    }
    return lista;
  })();
  anfitrion.iniciar();
  await pasar(5_000);
  const quedaba = anfitrion.estado().partida!.turno!.limite! - Date.now();
  red.ausentar(anfitrion.codigo, true);
  await pasar(12 * MIN);
  caro!.salir();
  red.ausentar(anfitrion.codigo, false);
  const vuelto = new ClienteBichos({ transport: red.transporte('beto'), codigo: anfitrion.codigo, apodo: 'x', ahora: Date.now });
  await pasar(1_000);
  const enSuPantalla = () => anfitrion.estado().partida!.turno!.limite! - anfitrion.tiempoAnfitrion();
  const primero = enSuPantalla();
  for (let i = 0; i < 20; i++) {
    await pasar(1_100);
    const host = enSuPantalla();
    const invitado = vuelto.vista().estado!.partida!.turno!.limite! - vuelto.tiempoAnfitrion();
    // En la pantalla de quien dirige no se mueve ni un milisegundo.
    expect(host).toBe(primero);
    expect(Math.abs(host - quedaba)).toBeLessThan(600);
    expect(Math.abs(invitado - quedaba)).toBeLessThan(600);
  }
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

describe('pantalla de espera', () => {
  const pintar = (falta?: string) => {
    vi.stubGlobal('location', { origin: 'http://local', pathname: '/ludo/' });
    const jugadores = ['ana', 'beto'].map((id) => ({ id, apodo: id, conectado: true }));
    const estado = { codigo: 'ABCDEF', titulo: 'Sala', jugadores, anfitrionId: 'ana', conClave: false, entradaAbierta: true, sucesos: [] };
    const html = renderToStaticMarkup(
      createElement(Espera, {
        mesa: { estado, yo: 'ana', esAnfitrion: true } as never,
        juego: { nombre: 'Ludo', cupo: 4 } as never,
        alertas: null,
        ayuda: null,
        falta,
      }),
    );
    vi.unstubAllGlobals();
    return { apagado: /<button[^>]*disabled=""[^>]*>Empezar partida/.test(html), html };
  };

  it('sin `falta` se empieza con dos; con texto, el botón queda apagado y lo dice', () => {
    expect(pintar()).toMatchObject({ apagado: false, html: expect.stringContaining('Listos: 2 conectados.') });
    expect(pintar('Faltan 2 para jugar en parejas')).toMatchObject({
      apagado: true,
      html: expect.stringContaining('Faltan 2 para jugar en parejas'),
    });
  });
});
