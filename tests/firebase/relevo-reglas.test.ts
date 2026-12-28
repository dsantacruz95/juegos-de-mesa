// Quién puede leer la copia de una sala, tomar el mando o cerrarla, contra `database.rules.json`.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

type Env = Awaited<ReturnType<typeof initializeTestEnvironment>>;
let env: Env;

const AHORA = { '.sv': 'timestamp' };
const S = 'K7M2QX';
const ENLACE = '0123456789abcdef';
const M0 = '0'.repeat(16);
const M1 = '1'.repeat(16);
const M2 = '2'.repeat(16);

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-zas',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
  });
});
beforeEach(() => env.clearDatabase());
afterAll(() => env.cleanup());

const db = (uid: string, proveedor = 'google.com') =>
  env.authenticatedContext(uid, { firebase: { sign_in_provider: proveedor } } as never).database();
type Db = ReturnType<typeof db>;
const sembrar = (datos: Record<string, unknown>) =>
  env.withSecurityRulesDisabled(async (c) => {
    await c.database().ref().update(datos);
  });
const leer = async (ruta: string) => {
  let valor: any;
  await env.withSecurityRulesDisabled(async (c) => {
    valor = (await c.database().ref(ruta).get()).val();
  });
  return valor;
};

interface Mesa {
  /** Hace cuántos ms se marcó la caída. */
  caida?: number;
  /** Hace cuántos ms se guardó la copia. */
  latido?: number;
  relevo?: string | null;
  cerrada?: boolean;
}

/** Ana dirige; Beto y Caro están sentados. */
async function mesa({ caida, latido = 1_000, relevo = 'solo', cerrada }: Mesa = {}) {
  const ya = Date.now();
  const creada = ya - 7_200_000;
  await sembrar({
    [`salas/${S}`]: {
      anfitrion: 'ana',
      creada,
      mando: M0,
      relevo,
      ...(caida === undefined ? {} : { caida: ya - caida }),
      ...(cerrada ? { cerrada } : {}),
    },
    // Toda cuenta que se sentó tiene límites: los escribió al crear o al entrar.
    'limites/ana/sala': { t: 1, c: S },
    'limites/beto/enlace': { t: 1, r: 'x' },
    'limites/caro/enlace': { t: 1, r: 'x' },
    [`guardadas/${S}`]: { c: creada, m: M0, t: ya - latido, e: '{"secreto":1}', s: { ana: true, beto: true, caro: true } },
  });
  return creada;
}

const tomar = (quien: Db, uid: string, mando = M1) =>
  quien.ref(`salas/${S}`).update({ anfitrion: uid, mando, tomada: AHORA, caida: AHORA });
const copia = (creada: number, m: string, e = 'nueva') => ({ c: creada, m, t: AHORA, e, s: { ana: true } });

describe('la copia', () => {
  it('solo la lee quien dirige', async () => {
    await mesa();
    await assertSucceeds(db('ana').ref(`guardadas/${S}`).get());
    await assertFails(db('beto').ref(`guardadas/${S}`).get());
    await assertFails(db('beto').ref(`guardadas/${S}/e`).get());
    await assertFails(db('dani').ref(`guardadas/${S}`).get());
    await assertFails(db('ana', 'anonymous').ref(`guardadas/${S}`).get());
    await assertFails(db('ana').ref('guardadas').get());
    await assertFails(env.unauthenticatedContext().database().ref(`guardadas/${S}`).get());
  });

  it('no pasa de 64 KB, y solo la escribe quien dirige con su mando', async () => {
    const creada = await mesa();
    const ana = db('ana');
    await assertFails(ana.ref(`guardadas/${S}`).set(copia(creada, M0, 'x'.repeat(65_537))));
    await assertSucceeds(ana.ref(`guardadas/${S}`).set(copia(creada, M0, 'x'.repeat(65_536))));
    await assertFails(ana.ref(`guardadas/${S}`).set(copia(creada, M1)));
    await assertFails(db('beto').ref(`guardadas/${S}`).set(copia(creada, M0)));
    await assertFails(ana.ref(`guardadas/${S}`).set({ ...copia(creada, M0), otro: 1 }));
  });

  it('solo sienta a cuentas que existen: no sirve de almacén', async () => {
    const creada = await mesa();
    const ana = db('ana');
    await assertFails(ana.ref(`guardadas/${S}`).set({ ...copia(creada, M0), s: { ana: true, inventada: true } }));
    await assertFails(ana.ref(`guardadas/${S}/s/inventada`).set(true));
    await assertSucceeds(ana.ref(`guardadas/${S}`).set({ ...copia(creada, M0), s: { ana: true, beto: true } }));
  });

  it('reutilizar un código exige una `creada` nueva', async () => {
    const creada = await mesa({ caida: 90_000_000 });
    const eva = db('eva');
    const crear = (valor: unknown) =>
      eva.ref().update({
        [`salas/${S}`]: { anfitrion: 'eva', creada: valor, mando: M1 },
        'limites/eva/sala': { t: AHORA, c: S },
      });
    await assertFails(crear(creada));
    await assertFails(eva.ref(`guardadas/${S}/e`).get());
    await assertSucceeds(crear(AHORA));
  });

  it('quien dirige puede vetar a quien solo ha creado salas', async () => {
    await mesa();
    await sembrar({ 'limites/dani/sala': { t: 1, c: 'ABCDEF' } });
    await assertSucceeds(db('ana').ref(`vetados/${S}/dani`).set(true));
    await assertFails(db('ana').ref(`vetados/${S}/inventada`).set(true));
  });

  it('la de una sala anterior no se puede leer al reutilizar el código', async () => {
    const creada = await mesa({ caida: 90_000_000 });
    const eva = db('eva');
    await assertSucceeds(
      eva.ref().update({
        [`salas/${S}`]: { anfitrion: 'eva', creada: AHORA, mando: M1 },
        'limites/eva/sala': { t: AHORA, c: S },
      }),
    );
    await assertFails(eva.ref(`guardadas/${S}`).get());
    const nueva = (await leer(`salas/${S}/creada`)) as number;
    // Tampoco atándola a la sala nueva.
    await assertFails(eva.ref(`guardadas/${S}`).update({ c: nueva, m: M1, t: AHORA }));
    await assertFails(eva.ref(`guardadas/${S}/c`).set(nueva));
    expect(await leer(`guardadas/${S}/c`)).toBe(creada);
    await assertSucceeds(eva.ref(`guardadas/${S}`).remove());
    await assertSucceeds(eva.ref(`guardadas/${S}`).set(copia(nueva, M1)));
  });
});

describe('tomar el mando', () => {
  it('sentado y con la sala caída hace 5 s: sí, y entonces lee la copia', async () => {
    await mesa({ caida: 5_000 });
    const beto = db('beto');
    await assertSucceeds(tomar(beto, 'beto'));
    expect((await beto.ref(`guardadas/${S}/e`).get()).val()).toBe('{"secreto":1}');
    await assertFails(db('ana').ref(`guardadas/${S}`).get());
  });

  it('dos a la vez: gana uno', async () => {
    await mesa({ caida: 5_000 });
    const intentos = await Promise.allSettled([tomar(db('beto'), 'beto', M1), tomar(db('caro'), 'caro', M2)]);
    expect(intentos.map((i) => i.status).sort()).toEqual(['fulfilled', 'rejected']);
    const sala = await leer(`salas/${S}`);
    expect([['beto', M1], ['caro', M2]]).toContainEqual([sala.anfitrion, sala.mando]);
  });

  it.each([
    ['viva', {}],
    ['recién caída', { caida: 2_000 }],
    ['vencida', { caida: 3_601_000 }],
    ['cerrada a propósito', { caida: 60_000, cerrada: true }],
    ['de un juego sin relevo', { caida: 60_000, relevo: null }],
  ])('no con la sala %s', async (_, opciones) => {
    await mesa(opciones);
    await assertFails(tomar(db('beto'), 'beto'));
  });

  it('no sin asiento, sin mando nuevo, a nombre de otro, sin Google ni a medias', async () => {
    await mesa({ caida: 60_000 });
    const beto = db('beto');
    await assertFails(tomar(db('dani'), 'dani'));
    await assertFails(tomar(beto, 'beto', M0));
    await assertFails(tomar(beto, 'caro'));
    await assertFails(tomar(db('beto', 'anonymous'), 'beto'));
    await assertFails(tomar(db('beto', 'password'), 'beto'));
    await assertFails(beto.ref(`salas/${S}`).update({ anfitrion: 'beto', mando: M1, caida: AHORA }));
    await assertFails(beto.ref(`salas/${S}`).update({ anfitrion: 'beto', mando: M1, tomada: AHORA, caida: null }));
    await assertFails(beto.ref(`salas/${S}`).update({ anfitrion: 'beto', mando: M1, tomada: AHORA, caida: AHORA, creada: AHORA }));
  });

  it('congelado sin que el servidor lo note: solo a los 45 s sin guardar', async () => {
    await mesa({ latido: 40_000 });
    await assertFails(tomar(db('beto'), 'beto'));
    await env.clearDatabase();
    await mesa({ latido: 46_000 });
    await assertSucceeds(tomar(db('beto'), 'beto'));
  });

  it('quien la dirigía la retoma cuando quiera, también desde otro equipo', async () => {
    await mesa({ caida: 100, relevo: null });
    await assertSucceeds(tomar(db('ana'), 'ana'));
    await assertSucceeds(tomar(db('ana'), 'ana', M2));
  });
});

describe('quien perdió el mando no puede tocar nada', () => {
  it('ni la copia, ni la sala, ni los mensajes, ni recuperarlo', async () => {
    const creada = await mesa({ caida: 5_000 });
    await assertSucceeds(tomar(db('beto'), 'beto'));
    const ana = db('ana');
    await assertFails(ana.ref(`guardadas/${S}`).set(copia(creada, M0, 'vieja')));
    await assertFails(ana.ref(`guardadas/${S}`).set(copia(creada, M1, 'vieja')));
    await assertFails(ana.ref(`guardadas/${S}`).remove());
    await assertFails(ana.ref(`salas/${S}/caida`).set(AHORA));
    await assertFails(ana.ref(`salas/${S}/caida`).remove());
    await assertFails(ana.ref(`salas/${S}`).update({ caida: AHORA, mando: M0 }));
    await assertFails(ana.ref(`salas/${S}/cerrada`).set(true));
    await assertFails(ana.ref(`haciaInvitado/${S}`).remove());
    // Vuelve como jugadora: con la sala viva no la puede tomar por la fuerza.
    await sembrar({ [`salas/${S}/caida`]: null, [`guardadas/${S}/t`]: Date.now() });
    await assertFails(tomar(ana, 'ana', M2));
  });

  it('dos equipos de la misma cuenta: las órdenes del anterior se rechazan', async () => {
    const creada = await mesa({ caida: 5_000 });
    const ana = db('ana');
    await assertSucceeds(tomar(ana, 'ana', M1));
    await assertFails(ana.ref(`guardadas/${S}`).set(copia(creada, M0, 'vieja')));
    // Lo que el equipo viejo dejó dicho para cuando se corte, y su cierre.
    await assertFails(ana.ref(`salas/${S}`).update({ caida: AHORA, mando: M0 }));
    await assertFails(ana.ref(`salas/${S}`).update({ cerrada: true, caida: AHORA, mando: M0 }));
    await assertFails(
      ana.ref().update({
        [`salas/${S}/cerrada`]: true,
        [`salas/${S}/caida`]: AHORA,
        [`salas/${S}/mando`]: M0,
        [`guardadas/${S}`]: null,
      }),
    );
    await assertSucceeds(ana.ref(`guardadas/${S}`).set(copia(creada, M1)));
  });
});

describe('cierre a propósito', () => {
  it('no se deshace: un corte viejo que llegue después no la deja en pausa', async () => {
    await mesa();
    const ana = db('ana');
    await assertSucceeds(ana.ref(`salas/${S}`).update({ cerrada: true, caida: AHORA, mando: M0 }));
    await assertSucceeds(ana.ref(`salas/${S}`).update({ caida: AHORA, mando: M0 }));
    expect(await leer(`salas/${S}/cerrada`)).toBe(true);
    await assertFails(ana.ref(`salas/${S}/cerrada`).remove());
    await assertFails(ana.ref(`salas/${S}/cerrada`).set(false));
    await sembrar({ [`salas/${S}/caida`]: Date.now() - 60_000 });
    await assertFails(tomar(db('beto'), 'beto'));
    await assertFails(tomar(ana, 'ana'));
    // Aunque algo quitara la marca, en una sala cerrada no se abren enlaces.
    await sembrar({ [`salas/${S}/caida`]: null });
    await assertFails(
      db('eva').ref().update({
        [`haciaAnfitrion/${S}/eva/${ENLACE}/abierto`]: AHORA,
        'limites/eva/enlace': { t: AHORA, r: `${S}/${ENLACE}` },
      }),
    );
  });
});

describe('cuenta', () => {
  it('una sesión anónima no crea, no lee, no ve el lobby ni abre enlaces', async () => {
    await mesa();
    const x = db('x', 'anonymous');
    const enlace = {
      [`haciaAnfitrion/${S}/x/${ENLACE}/abierto`]: AHORA,
      'limites/x/enlace': { t: AHORA, r: `${S}/${ENLACE}` },
    };
    await assertFails(x.ref(`salas/${S}`).get());
    await assertFails(x.ref('lobby').orderByChild('ts').limitToLast(50).get());
    await assertFails(
      x.ref().update({ 'salas/ABCDEF': { anfitrion: 'x', creada: AHORA, mando: M0 }, 'limites/x/sala': { t: AHORA, c: 'ABCDEF' } }),
    );
    await assertFails(x.ref().update(enlace));
    await assertFails(x.ref('limites/x').get());
    await assertSucceeds(db('x').ref().update(enlace));
  });

  it('cada quien lee sus límites, y no los de otro', async () => {
    await sembrar({ 'limites/ana/sala': { t: 1, c: S } });
    await assertSucceeds(db('ana').ref('limites/ana/sala/c').get());
    await assertFails(db('beto').ref('limites/ana/sala/c').get());
  });

  it('el lobby admite a BINGO, con sus jugadores', async () => {
    await mesa();
    await sembrar({ 'limites/ana/sala': { t: 1, c: S } });
    const anuncio = { t: 'Bingo', u: 'PE', n: 20, e: 'esperando', k: false, ts: AHORA, j: 'bingo' };
    const ana = db('ana');
    await assertSucceeds(ana.ref(`lobby/${S}`).set(anuncio));
    await sembrar({ [`lobby/${S}`]: null });
    await assertFails(ana.ref(`lobby/${S}`).set({ ...anuncio, j: 'Otro Juego' }));
    await assertFails(ana.ref(`lobby/${S}`).set({ ...anuncio, n: 100 }));
  });
});
