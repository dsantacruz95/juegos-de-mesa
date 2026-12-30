// Quién puede leer y escribir lo que se cuenta, y que contar conviva con las reglas de antes.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { goOffline } from 'firebase/database';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { contar, type Metricas, type SalaContable } from '../../src/metricas/contar';
import { crearMetricasFirebase } from '../../src/metricas/firebase';
import { crearLectorFirebase } from '../../src/panel/lector';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../../src/sala/anfitrion';
import { Cliente } from '../../src/sala/cliente';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import { admin, cerrarSesiones, dormir, hasta, limpiar, nuevaSesion } from './apoyo';

const REGLAS = readFileSync('database.rules.json', 'utf8');
const AHORA = { '.sv': 'timestamp' };
const SALA = 'K7M2QX';
const OTRA = 'ABCDEF';
const FICHA = '0123456789abcdef';
const FICHA_2 = 'fedcba9876543210';

describe('permisos', () => {
  let env: Awaited<ReturnType<typeof initializeTestEnvironment>>;
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-zas', database: { rules: REGLAS, host: '127.0.0.1', port: 9000 } });
  });
  afterAll(() => env.cleanup());

  const db = (uid: string, proveedor = 'google.com') =>
    env.authenticatedContext(uid, { firebase: { sign_in_provider: proveedor } } as never).database();
  type Db = ReturnType<typeof db>;
  const sembrar = (datos: Record<string, unknown>) =>
    env.withSecurityRulesDisabled(async (c) => {
      await c.database().ref().update(datos);
    });
  const viva = (extra: object = {}) => ({ j: 'ludo', n: 2, c: 3, e: 'jugando', ts: AHORA, ...extra });
  const abrir = (quien: Db, uid: string, id = FICHA, ficha: object = {}) =>
    quien.ref().update({
      [`metricas/partidas/${id}`]: { j: 'ludo', i: AHORA, n: 2, o: 'rp', ...ficha },
      [`limites/${uid}/ficha`]: { t: AHORA, r: id },
    });

  /** Ana dirige una sala; Beto ha entrado en ella; Diana es la dueña del sitio. */
  beforeEach(async () => {
    await env.clearDatabase();
    await sembrar({
      [`salas/${SALA}`]: { anfitrion: 'ana', creada: 1, mando: FICHA },
      'limites/ana/sala': { t: 1, c: SALA },
      'limites/beto/enlace': { t: 1, r: `${SALA}/${FICHA}` },
      'duenos/diana': true,
      [`metricas/ahora/${OTRA}`]: { j: 'zas', n: 2, c: 2, e: 'esperando', ts: 1 },
      [`metricas/partidas/${FICHA_2}`]: { j: 'zas', i: 1, n: 2 },
    });
  });

  it('solo la cuenta dueña lee lo contado', async () => {
    const rutas = ['metricas', 'metricas/ahora', 'metricas/partidas', `metricas/ahora/${OTRA}`, `metricas/partidas/${FICHA_2}`];
    for (const quien of [env.unauthenticatedContext().database(), db('ana'), db('beto'), db('diana2')]) {
      for (const ruta of rutas) await assertFails(quien.ref(ruta).get());
      await assertFails(quien.ref('metricas/ahora').orderByChild('ts').startAt(0).get());
      await assertFails(quien.ref('metricas/partidas').orderByChild('i').limitToLast(1).get());
    }
    await assertSucceeds(db('diana').ref('metricas/ahora').orderByChild('ts').startAt(0).get());
    await assertSucceeds(db('diana').ref('metricas/partidas').orderByChild('i').startAt(0).get());
  });

  it('nadie lee ni escribe `duenos`, ni la propia dueña', async () => {
    const personas: [Db, string][] = [[env.unauthenticatedContext().database(), 'x'], [db('ana'), 'ana'], [db('diana'), 'diana']];
    for (const [quien, uid] of personas) {
      for (const ruta of ['duenos', `duenos/${uid}`, 'duenos/diana']) {
        await assertFails(quien.ref(ruta).get());
        await assertFails(quien.ref(ruta).set(ruta === 'duenos' ? { [uid]: true } : true));
        await assertFails(quien.ref(ruta).remove());
      }
      await assertFails(quien.ref().update({ [`duenos/${uid}`]: true, [`limites/${uid}/ficha`]: { t: AHORA, r: FICHA } }));
    }
  });

  it('la sala en vivo la escribe solo quien la dirige, con su forma y sin prisa', async () => {
    const ana = db('ana').ref(`metricas/ahora/${SALA}`);
    for (const quien of [env.unauthenticatedContext().database(), db('beto'), db('diana'), db('ana', 'anonymous')])
      await assertFails(quien.ref(`metricas/ahora/${SALA}`).set(viva()));
    await assertFails(db('ana').ref(`metricas/ahora/${OTRA}`).set(viva()));
    for (const mala of [{ j: 'Ludo!' }, { n: -1 }, { n: 1.5 }, { n: 100 }, { c: 0 }, { e: 'otra' }, { ts: 5 }, { p: 'corta' }, { apodo: 'Ana' }])
      await assertFails(ana.set(viva(mala)));
    await assertSucceeds(ana.set(viva({ p: FICHA })));
    await assertFails(ana.set(viva()));
    await sembrar({ [`metricas/ahora/${SALA}/ts`]: Date.now() - 5_000 });
    await assertSucceeds(ana.set(viva()));
    await assertSucceeds(ana.child('p').get());
    await assertFails(db('beto').ref(`metricas/ahora/${SALA}/p`).get());
    await assertFails(db('beto').ref(`metricas/ahora/${SALA}`).remove());
    await assertSucceeds(ana.remove());
  });

  it('la dueña borra lo que quedó de una sala, pero no inventa ninguna', async () => {
    await assertSucceeds(db('diana').ref('metricas/ahora').update({ [OTRA]: null }));
    await assertFails(db('diana').ref(`metricas/ahora/${OTRA}`).set(viva()));
    await assertFails(db('diana').ref(`metricas/partidas/${FICHA_2}`).remove());
    await assertFails(db('diana').ref('metricas').remove());
  });

  it('abrir una ficha exige dirigir una sala, la marca de la cuenta y su forma', async () => {
    const ana = db('ana');
    await assertFails(abrir(db('beto'), 'beto'));
    await assertFails(abrir(db('diana'), 'diana'));
    await assertFails(abrir(db('ana', 'anonymous'), 'ana'));
    await assertFails(ana.ref(`metricas/partidas/${FICHA}`).set({ j: 'ludo', i: AHORA, n: 2 }));
    await assertFails(abrir(ana, 'ana', 'no-es-un-id'));
    for (const mala of [{ j: 'LUDO' }, { i: 5 }, { n: 0 }, { o: 'RP' }, { o: 'abcde' }, { f: AHORA }, { uid: 'ana' }]) await assertFails(abrir(ana, 'ana', FICHA, mala));
    await assertSucceeds(abrir(ana, 'ana'));
  });

  it('una cuenta abre una ficha cada 20 s, ni dos juntas', async () => {
    const ana = db('ana');
    await assertFails(
      ana.ref().update({
        [`metricas/partidas/${FICHA}`]: { j: 'ludo', i: AHORA, n: 2 },
        ['metricas/partidas/aaaaaaaaaaaaaaaa']: { j: 'ludo', i: AHORA, n: 2 },
        'limites/ana/ficha': { t: AHORA, r: FICHA },
      }),
    );
    await assertSucceeds(abrir(ana, 'ana'));
    await assertFails(abrir(ana, 'ana', 'aaaaaaaaaaaaaaaa'));
    await assertFails(ana.ref('limites/ana/ficha').remove());
    await sembrar({ 'limites/ana/ficha/t': Date.now() - 21_000 });
    await assertSucceeds(abrir(ana, 'ana', 'aaaaaaaaaaaaaaaa'));
  });

  it('una ficha se cierra una vez, con la hora de verdad, y no se cambia ni se borra', async () => {
    const ana = db('ana');
    await assertSucceeds(abrir(ana, 'ana'));
    const ficha = ana.ref(`metricas/partidas/${FICHA}`);
    await assertFails(ficha.child('f').set(5));
    await assertFails(db('beto').ref(`metricas/partidas/${FICHA}/f`).set(AHORA));
    await assertFails(ana.ref('metricas/partidas/aaaaaaaaaaaaaaaa/f').set(AHORA));
    await assertSucceeds(ficha.child('f').set(AHORA));
    await assertFails(ficha.child('f').set(AHORA));
    await assertFails(ficha.child('n').set(9));
    await assertFails(ficha.remove());
    await assertFails(abrir(ana, 'ana', FICHA));
  });
});

describe('contando salas de verdad', () => {
  const NS = 'ns=demo-zas-default-rtdb';
  const ponerReglas = async (reglas: string) => {
    const r = await fetch(`http://127.0.0.1:9000/.settings/rules.json?${NS}`, { method: 'PUT', headers: { Authorization: 'Bearer owner' }, body: reglas });
    expect(r.status, await r.text()).toBe(200);
  };
  const cierres: (() => void)[] = [];
  beforeEach(limpiar);
  afterEach(() => {
    for (const cerrar of cierres.splice(0).reverse()) cerrar();
  });
  afterAll(async () => {
    await ponerReglas(REGLAS);
    await cerrarSesiones();
  });

  const via = (sesion: Sesion) => crearTransporteFirebase(async () => sesion);
  async function sala(sesion: Sesion) {
    const a = await crearAnfitrion({ transport: via(sesion), categorias: CATEGORIAS, apodo: 'Ana', titulo: 'Los viernes', ubicacion: 'PE', enLobby: false });
    cierres.push(() => a.cerrar());
    return a;
  }
  function entrar(sesion: Sesion, codigo: string, apodo: string) {
    const c = new Cliente({ transport: via(sesion), codigo, apodo, dirigir: () => tomarAnfitrion(codigo, { transport: via(sesion) }) });
    cierres.push(() => {
      (c.vista().anfitrion as Anfitrion | null)?.cerrar();
      c.salir();
    });
    return c;
  }
  /** La sala de verdad, con un final de partida que la prueba decide. */
  function conFinal(anfitrion: Anfitrion) {
    let fin = false;
    const oyentes: (() => void)[] = [];
    const vista = () => {
      const v = anfitrion.vista();
      return fin ? { ...v, estado: { ...v.estado, partida: { fase: 'finPartida' } } } : v;
    };
    const contable: SalaContable = {
      codigo: anfitrion.codigo,
      navegadores: () => anfitrion.navegadores(),
      vista,
      observar: (f) => {
        oyentes.push(() => f(vista()));
        return anfitrion.observar(() => f(vista()));
      },
    };
    const terminar = () => {
      fin = true;
      for (const avisar of oyentes) avisar();
    };
    return { contable, terminar };
  }
  const contarla = (contable: SalaContable, sesion: Sesion) => {
    const red = crearMetricasFirebase(async () => sesion);
    const espia = Object.fromEntries(Object.entries(red).map(([k, f]) => [k, vi.fn(f as never)])) as unknown as { [K in keyof Metricas]: ReturnType<typeof vi.fn> };
    cierres.push(contar('zas', contable, espia as unknown as Metricas));
    return espia;
  };
  const fichas = async () => Object.entries((await admin('metricas/partidas')) ?? {}) as [string, Record<string, unknown>][];

  it('cuenta la sala, sigue la misma partida cuando otro toma el mando y la ve terminar', { timeout: 120_000 }, async () => {
    const [ana, beto, caro] = [await nuevaSesion('ana-m'), await nuevaSesion('beto-m'), await nuevaSesion('caro-m')];
    const a = await sala(ana);
    contarla(a, ana);
    const b = entrar(beto, a.codigo, 'Beto');
    await hasta(() => b.vista().situacion === 'dentro', 'entra Beto');
    const c = entrar(caro, a.codigo, 'Caro');
    await hasta(() => c.vista().situacion === 'dentro', 'entra Caro');
    expect(a.navegadores()).toBe(3);
    a.iniciar();
    await hasta(async () => (await fichas()).length === 1, 'se abre la ficha');
    const [id, ficha] = (await fichas())[0]!;
    expect(ficha).toEqual({ j: 'zas', n: 3, i: expect.any(Number) });
    await hasta(async () => (await admin(`metricas/ahora/${a.codigo}`))?.p === id, 'la sala en vivo la nombra');
    expect(await admin(`metricas/ahora/${a.codigo}`)).toEqual({ j: 'zas', n: 3, c: 3, e: 'jugando', p: id, ts: expect.any(Number) });

    goOffline(ana.db);
    const nuevo = () => (b.vista().anfitrion ?? c.vista().anfitrion) as Anfitrion | null;
    await hasta(() => nuevo() !== null, 'otro toma el mando', 60_000);
    const suya = b.vista().anfitrion ? beto : caro;
    const { contable, terminar } = conFinal(nuevo()!);
    contarla(contable, suya);
    await dormir(1_000);
    expect(await admin(`metricas/ahora/${a.codigo}/p`)).toBe(id);
    terminar();
    await hasta(async () => !!(await fichas())[0]![1].f, 'la ficha se cierra');
    expect(await fichas()).toHaveLength(1);
    nuevo()!.cerrar();
    await hasta(async () => (await admin('metricas/ahora')) === null, 'la sala en vivo se borra al cerrarla');
  });

  it('con las reglas de antes la partida sigue igual, y se deja de insistir', { timeout: 120_000 }, async () => {
    const antes = JSON.parse(REGLAS);
    delete antes.rules.metricas;
    delete antes.rules.duenos;
    delete antes.rules.limites.$uid.ficha;
    await ponerReglas(JSON.stringify(antes));
    const [ana, beto] = [await nuevaSesion('ana-v'), await nuevaSesion('beto-v')];
    const a = await sala(ana);
    const espia = contarla(a, ana);
    const b = entrar(beto, a.codigo, 'Beto');
    await hasta(() => b.vista().situacion === 'dentro', 'entra Beto');
    expect(a.iniciar()).toBeNull();
    await hasta(() => b.vista().estado?.partida?.fase === 'turno', 'Beto ve la partida');
    await dormir(40_000);
    expect(espia.enVivo.mock.calls.length + espia.abrir.mock.calls.length).toBe(3);
    // La sala no se enteró: sigue con señal y nadie se cayó.
    expect(a.vista()).toMatchObject({ terminada: null, senalActiva: true });
    expect(a.estado().jugadores.every((j) => j.conectado)).toBe(true);
    expect(await admin('metricas')).toBeNull();
    await ponerReglas(REGLAS);
  });

  it('el panel lee lo de ahora y el historial, limpia lo viejo, y a otra cuenta le dice que no', async () => {
    const [ana, eli] = [await nuevaSesion('ana-p'), await nuevaSesion('eli-p')];
    const t = Date.now();
    await admin(`duenos/${ana.uid}`, 'PUT', true);
    await admin('metricas', 'PUT', {
      ahora: {
        AAAAAA: { j: 'ludo', n: 3, c: 4, e: 'jugando', ts: t },
        BBBBBB: { j: 'zas', n: 2, c: 2, e: 'esperando', ts: t - 400_000 },
        CCCCCC: { j: 'zas', n: 2, c: 2, e: 'esperando', ts: t - 2 * 86_400_000 },
        DDDDDD: { j: 'zas', n: 'dos', c: 2, e: 'esperando', ts: t },
      },
      partidas: {
        [FICHA]: { j: 'ludo', i: t - 60_000, f: t, n: 3, o: 'r' },
        [FICHA_2]: { j: 'zas', i: t - 40 * 86_400_000, n: 2 },
        aaaaaaaaaaaaaaaa: { j: 7, i: t, n: 2 },
      },
    });
    const lector = crearLectorFirebase(async () => ana);
    const ahora = vi.fn();
    const partidas = vi.fn();
    const negado = vi.fn();
    const conexion = vi.fn();
    cierres.push(lector.ahora(ahora, negado), lector.partidas(t - 30 * 86_400_000, partidas, negado), lector.conexion(conexion));
    await hasta(() => ahora.mock.calls.length > 0 && partidas.mock.calls.length > 0, 'llegan los datos');
    expect(ahora.mock.lastCall![0]).toEqual([{ j: 'ludo', n: 3, c: 4, e: 'jugando' }]);
    expect(partidas.mock.lastCall![0]).toEqual([{ j: 'ludo', i: t - 60_000, f: t, n: 3, o: 'r' }]);
    expect(conexion.mock.lastCall![0]).toBe(true);
    await hasta(async () => (await admin('metricas/ahora/CCCCCC')) === null, 'se limpia lo de hace más de un día');
    expect(await admin('metricas/ahora/BBBBBB')).not.toBeNull();
    // Lo nuevo llega solo.
    await admin('metricas/ahora/EEEEEE', 'PUT', { j: 'bingo', n: 9, c: 10, e: 'jugando', ts: Date.now() });
    await hasta(() => ahora.mock.lastCall![0].length === 2, 'aparece la sala nueva');
    expect(negado).not.toHaveBeenCalled();

    const ajeno = crearLectorFirebase(async () => eli);
    const nada = vi.fn();
    cierres.push(ajeno.ahora(nada, negado));
    await hasta(() => negado.mock.calls.length > 0, 'se le niega');
    expect(nada).not.toHaveBeenCalled();
  });
});
