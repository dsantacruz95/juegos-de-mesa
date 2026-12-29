// Cada permiso y cada denegación de `database.rules.json`, con varias identidades.
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

type Env = Awaited<ReturnType<typeof initializeTestEnvironment>>;
let env: Env;

const AHORA = { '.sv': 'timestamp' };
const DIA = 86_400_000;
const SALA = 'K7M2QX';
const OTRA = 'ABCDEF';
const ENLACE = '0123456789abcdef';
const ENLACE_2 = 'fedcba9876543210';
const MANDO = '0123456789abcdef';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-zas',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
  });
});
beforeEach(() => env.clearDatabase());
afterAll(() => env.cleanup());

const google = { firebase: { sign_in_provider: 'google.com' } };
const db = (uid: string) => env.authenticatedContext(uid, google as never).database();
const sinSesion = () => env.unauthenticatedContext().database();
type Db = ReturnType<typeof db>;

const sembrar = (datos: Record<string, unknown>) =>
  env.withSecurityRulesDisabled(async (c) => {
    await c.database().ref().update(datos);
  });
async function leer(ruta: string): Promise<any> {
  let valor: unknown;
  await env.withSecurityRulesDisabled(async (c) => {
    valor = (await c.database().ref(ruta).get()).val();
  });
  return valor;
}

const crear = (quien: Db, uid: string, codigo = SALA) =>
  quien.ref().update({
    [`salas/${codigo}`]: { anfitrion: uid, creada: AHORA, mando: MANDO },
    [`limites/${uid}/sala`]: { t: AHORA, c: codigo },
  });
const abrirEnlace = (quien: Db, uid: string, enlace = ENLACE, codigo = SALA) =>
  quien.ref().update({
    [`haciaAnfitrion/${codigo}/${uid}/${enlace}/abierto`]: AHORA,
    [`limites/${uid}/enlace`]: { t: AHORA, r: `${codigo}/${enlace}` },
  });
const subida = (uid: string, enlace = ENLACE, codigo = SALA) => `haciaAnfitrion/${codigo}/${uid}/${enlace}`;
const bajada = (uid: string, enlace = ENLACE, codigo = SALA) => `haciaInvitado/${codigo}/${uid}/${enlace}`;
const sala = (extra: object = {}) => ({ anfitrion: 'ana', creada: 1, mando: MANDO, ...extra });
const anuncio = (extra: object = {}) => ({ t: 'Mi sala', u: 'PE', n: 1, e: 'esperando', k: false, ts: AHORA, ...extra });

/** Ana es anfitriona; Beto y Caro tienen un enlace abierto. */
async function mesa() {
  await sembrar({
    [`salas/${SALA}`]: sala(),
    [`${subida('beto')}/abierto`]: 1,
    [`${subida('caro', ENLACE_2)}/abierto`]: 1,
    // Lo que deja haber creado la sala y abierto los enlaces.
    'limites/ana/sala': { t: 1, c: SALA },
    'limites/beto/enlace': { t: 1, r: `${SALA}/${ENLACE}` },
    'limites/caro/enlace': { t: 1, r: `${SALA}/${ENLACE_2}` },
  });
  return { ana: db('ana'), beto: db('beto'), caro: db('caro') };
}

describe('sin sesión y por defecto', () => {
  it('no se lee ni se escribe nada', async () => {
    await mesa();
    const x = sinSesion();
    await assertFails(x.ref().get());
    for (const ruta of ['salas', `salas/${SALA}`, 'lobby', bajada('beto'), `haciaAnfitrion/${SALA}`]) {
      await assertFails(x.ref(ruta).get());
    }
    await assertFails(x.ref(`salas/${OTRA}`).set(sala()));
    await assertFails(x.ref(`lobby/${SALA}`).set(anuncio()));
    await assertFails(x.ref(`${subida('beto')}/m/1`).set({ n: 1, t: 'x' }));
    await assertFails(x.ref('limites/x/sala').set({ t: AHORA, c: OTRA }));
  });

  it('lo no declarado queda denegado', async () => {
    const { ana } = await mesa();
    await assertFails(ana.ref('otra').set(1));
    await assertFails(ana.ref().get());
    await assertFails(ana.ref(`salas/${SALA}/extra`).set(1));
    await assertFails(ana.ref('lobby').remove());
    await assertFails(ana.ref('salas').remove());
  });
});

describe('salas', () => {
  it('se lee con el código, pero no se listan', async () => {
    const { beto } = await mesa();
    await assertSucceeds(beto.ref(`salas/${SALA}`).get());
    await assertFails(beto.ref('salas').get());
    await assertFails(beto.ref('salas').orderByKey().limitToFirst(1).get());
  });

  it('crear exige el límite, un código válido y ser uno mismo el anfitrión', async () => {
    const dani = db('dani');
    await assertFails(dani.ref(`salas/${SALA}`).set({ anfitrion: 'dani', creada: AHORA, mando: MANDO }));
    await assertFails(crear(dani, 'dani', 'abcdef'));
    await assertFails(crear(dani, 'dani', 'K7M2Q0'));
    await assertFails(crear(dani, 'otro', SALA));
    await assertFails(
      dani.ref().update({
        [`salas/${SALA}`]: { anfitrion: 'dani', creada: 5, mando: MANDO },
        'limites/dani/sala': { t: AHORA, c: SALA },
      }),
    );
    await assertSucceeds(crear(dani, 'dani'));
  });

  it('el límite de 10 s no se salta con varias rutas ni borrando', async () => {
    const dani = db('dani');
    await assertFails(
      dani.ref().update({
        [`salas/${SALA}`]: { anfitrion: 'dani', creada: AHORA, mando: MANDO },
        [`salas/${OTRA}`]: { anfitrion: 'dani', creada: AHORA, mando: MANDO },
        'limites/dani/sala': { t: AHORA, c: SALA },
      }),
    );
    await assertSucceeds(crear(dani, 'dani'));
    await assertFails(crear(dani, 'dani', OTRA));
    await assertFails(dani.ref('limites/dani').remove());
    await assertFails(dani.ref('limites/dani/sala').remove());
    await assertFails(dani.ref('limites/dani/sala/t').remove());
    await assertFails(dani.ref('limites/dani/sala/c').remove());
    await assertFails(dani.ref('limites/dani/sala/c').set(OTRA));
    await assertFails(dani.ref('limites/dani/sala').set({ t: 1, c: OTRA }));
    await assertFails(dani.ref('limites/dani/sala/t').set(1));
    await assertFails(dani.ref('limites/dani/sala').set({ t: AHORA, c: OTRA }));
    await assertFails(
      dani.ref().update({
        'limites/dani': null,
        [`salas/${OTRA}`]: { anfitrion: 'dani', creada: AHORA, mando: MANDO },
      }),
    );
  });

  it('nadie toca los límites ajenos ni los lee, y no admiten relleno', async () => {
    const dani = db('dani');
    await assertFails(dani.ref('limites/ana/sala').set({ t: AHORA, c: SALA }));
    // Lo suyo sí: de ahí sale el código de su sala guardada.
    await assertSucceeds(dani.ref('limites/dani/sala').get());
    await assertFails(dani.ref('limites/ana/sala').get());
    await assertFails(dani.ref('limites/dani/basura').set('x'));
    await assertFails(dani.ref('limites/dani/sala').set({ t: AHORA, c: 'x'.repeat(33) }));
    await assertFails(dani.ref('limites/dani/sala').set({ t: AHORA, c: SALA, mas: 1 }));
  });

  it('no se roba una sala viva, caída hace poco ni ajena', async () => {
    await mesa();
    const eva = db('eva');
    await assertFails(crear(eva, 'eva'));
    await assertFails(eva.ref(`salas/${SALA}/anfitrion`).set('eva'));
    await assertFails(eva.ref(`salas/${SALA}/caida`).set(AHORA));
    await assertFails(eva.ref(`salas/${SALA}`).remove());
    await sembrar({ [`salas/${SALA}`]: sala({ caida: Date.now() - DIA + 60_000 }) });
    await assertFails(crear(eva, 'eva'));
    await assertFails(eva.ref(`salas/${SALA}/caida`).remove());
    await assertFails(
      eva.ref().update({ [`salas/${SALA}/caida`]: null, 'limites/eva/sala': { t: AHORA, c: SALA } }),
    );
  });

  it('a las 24 h el código se reutiliza entero: sin caida ni anfitrión anterior', async () => {
    await sembrar({ [`salas/${SALA}`]: sala({ caida: Date.now() - DIA - 60_000 }) });
    const eva = db('eva');
    const limite = { 'limites/eva/sala': { t: AHORA, c: SALA } };
    await assertFails(eva.ref().update({ ...limite, [`salas/${SALA}/anfitrion`]: 'eva' }));
    await assertFails(eva.ref().update({ ...limite, [`salas/${SALA}/caida`]: null }));
    await assertFails(eva.ref().update({ ...limite, [`salas/${SALA}/creada`]: AHORA, [`salas/${SALA}/caida`]: null }));
    await assertSucceeds(crear(eva, 'eva'));
    expect(await leer(`salas/${SALA}`)).toMatchObject({ anfitrion: 'eva' });
    expect((await leer(`salas/${SALA}`)).caida).toBeUndefined();
  });

  it('el anfitrión marca y quita caida, pero no puede ceder ni borrar la sala', async () => {
    const { ana } = await mesa();
    await assertSucceeds(ana.ref(`salas/${SALA}/caida`).set(AHORA));
    await assertFails(ana.ref(`salas/${SALA}/caida`).set(5));
    await assertSucceeds(ana.ref(`salas/${SALA}/caida`).remove());
    await assertFails(ana.ref(`salas/${SALA}/anfitrion`).set('eva'));
    await assertFails(ana.ref(`salas/${SALA}/anfitrion`).remove());
    await assertFails(ana.ref(`salas/${SALA}/creada`).remove());
    await assertFails(ana.ref(`salas/${SALA}`).remove());
  });
});

describe('bandejas', () => {
  it('un invitado no lee ni enumera bandejas, tampoco la de otro', async () => {
    const { ana, beto, caro } = await mesa();
    await sembrar({ [`${bajada('beto')}/m/1`]: { n: 1, t: 'privado' } });
    await assertSucceeds(beto.ref(bajada('beto')).get());
    await assertFails(caro.ref(bajada('beto')).get());
    await assertFails(caro.ref(`${bajada('beto')}/m/1`).get());
    await assertFails(caro.ref(`haciaInvitado/${SALA}`).get());
    await assertFails(caro.ref('haciaInvitado').get());
    await assertFails(caro.ref(subida('beto')).get());
    await assertFails(beto.ref(subida('beto')).get());
    await assertFails(beto.ref(`haciaAnfitrion/${SALA}`).get());
    await assertFails(ana.ref(bajada('beto')).get());
    await assertSucceeds(ana.ref(`haciaAnfitrion/${SALA}`).get());
  });

  it('un invitado no escribe en la de otro ni como anfitrión', async () => {
    const { caro, beto } = await mesa();
    await assertFails(caro.ref(`${subida('beto')}/m/1`).set({ n: 1, t: 'soy beto' }));
    await assertFails(abrirEnlace(caro, 'beto', ENLACE_2));
    await assertFails(caro.ref(subida('beto')).remove());
    await assertFails(caro.ref(bajada('beto')).remove());
    for (const quien of [caro, beto]) {
      await assertFails(quien.ref(`${bajada('beto')}/m/1`).set({ n: 1, t: 'soy el anfitrión' }));
      await assertFails(quien.ref(`${bajada('beto')}/fin`).set(true));
      await assertFails(quien.ref(`haciaInvitado/${SALA}`).remove());
      await assertFails(quien.ref(`haciaAnfitrion/${SALA}`).remove());
    }
  });

  it('el anfitrión de otra sala no entra en esta', async () => {
    const { ana } = await mesa();
    const eva = db('eva');
    await assertSucceeds(crear(eva, 'eva', OTRA));
    await assertFails(eva.ref(`haciaAnfitrion/${SALA}`).get());
    await assertFails(eva.ref(`${bajada('beto')}/m/1`).set({ n: 1, t: 'x' }));
    await assertFails(eva.ref(subida('beto')).remove());
    await assertFails(eva.ref(`vetados/${SALA}/beto`).set(true));
    await assertSucceeds(ana.ref(`${bajada('beto')}/m/1`).set({ n: 1, t: 'x' }));
  });

  it('abrir un enlace exige sala viva y el límite de 2 s, uno por actualización', async () => {
    await sembrar({ [`salas/${SALA}`]: sala() });
    const dani = db('dani');
    await assertFails(dani.ref(`${subida('dani')}/abierto`).set(AHORA));
    await assertFails(abrirEnlace(dani, 'dani', ENLACE, OTRA));
    await assertFails(abrirEnlace(dani, 'dani', 'corto'));
    await assertFails(
      dani.ref().update({
        [`${subida('dani')}/abierto`]: AHORA,
        [`${subida('dani', ENLACE_2)}/abierto`]: AHORA,
        'limites/dani/enlace': { t: AHORA, r: `${SALA}/${ENLACE}` },
      }),
    );
    await assertSucceeds(abrirEnlace(dani, 'dani'));
    await assertFails(abrirEnlace(dani, 'dani', ENLACE_2));
    await assertFails(dani.ref('limites/dani/enlace').remove());
    await assertFails(dani.ref('limites/dani/enlace/t').remove());
    await assertFails(dani.ref(`${subida('dani')}/abierto`).set(AHORA));
    await sembrar({ [`salas/${SALA}`]: sala({ caida: 5 }), 'limites/dani': null });
    await assertFails(abrirEnlace(dani, 'dani', ENLACE_2));
  });

  it('las ranuras no se pisan y los mensajes tienen forma y tamaño fijos', async () => {
    const { ana, beto } = await mesa();
    const arriba = (ranura: string | number) => beto.ref(`${subida('beto')}/m/${ranura}`);
    const abajo = (ranura: string | number) => ana.ref(`${bajada('beto')}/m/${ranura}`);
    await assertFails(arriba(1).set({ n: 1, t: 'x'.repeat(1_025) }));
    await assertFails(arriba(1).set({ n: 1, t: 'x', extra: 1 }));
    await assertFails(arriba(1).set({ n: '1', t: 'x' }));
    await assertFails(arriba(1).set({ t: 'x' }));
    await assertFails(arriba(32).set({ n: 32, t: 'x' }));
    await assertFails(arriba('a').set({ n: 1, t: 'x' }));
    await assertFails(beto.ref(`${subida('beto')}/m`).set('basura'));
    await assertFails(beto.ref(`${subida('beto')}/basura`).set('x'));
    await assertSucceeds(arriba(1).set({ n: 1, t: 'x'.repeat(1_024) }));
    await assertFails(arriba(1).set({ n: 33, t: 'pisa' }));
    await assertFails(beto.ref(`${subida('beto')}/m/1/t`).set('cambia'));
    await assertSucceeds(arriba(31).set({ n: 31, t: 'x' }));

    await assertFails(abajo(1).set({ n: 1, t: 'x'.repeat(24_577) }));
    await assertFails(abajo(32).set({ n: 32, t: 'x' }));
    await assertFails(ana.ref(`${bajada('beto')}/basura`).set('x'));
    await assertSucceeds(abajo(1).set({ n: 1, t: 'x'.repeat(24_576) }));
    await assertFails(abajo(1).set({ n: 33, t: 'pisa' }));
    await assertFails(ana.ref(`${bajada('beto')}/fin`).set('no'));
    await assertSucceeds(ana.ref(`${bajada('beto')}/fin`).set(true));
  });

  it('sin enlace abierto no se escribe en ninguna dirección', async () => {
    const { ana, beto } = await mesa();
    await assertFails(beto.ref(`${subida('beto', ENLACE_2)}/m/1`).set({ n: 1, t: 'x' }));
    await assertFails(ana.ref(`${bajada('beto', ENLACE_2)}/m/1`).set({ n: 1, t: 'x' }));
    await assertFails(ana.ref(`${bajada('beto', ENLACE_2)}/fin`).set(true));
    await assertFails(ana.ref(`${subida('beto')}/m/1`).set({ n: 1, t: 'en su nombre' }));
  });

  it('cada lado borra lo leído y limpia lo suyo', async () => {
    const { ana, beto, caro } = await mesa();
    await sembrar({ [`${subida('beto')}/m/1`]: { n: 1, t: 'a' }, [`${bajada('beto')}/m/1`]: { n: 1, t: 'b' } });
    await assertSucceeds(ana.ref(`${subida('beto')}/m/1`).remove());
    await assertSucceeds(beto.ref(`${bajada('beto')}/m/1`).remove());
    await assertSucceeds(beto.ref(subida('beto')).remove());
    await assertSucceeds(beto.ref(bajada('beto')).remove());
    await assertSucceeds(ana.ref(subida('caro', ENLACE_2)).remove());
    await assertSucceeds(ana.ref(`haciaAnfitrion/${SALA}`).remove());
    await assertSucceeds(ana.ref(`haciaInvitado/${SALA}`).remove());
    await assertFails(caro.ref(`${subida('caro', ENLACE_2)}/m/1`).set({ n: 1, t: 'x' }));
  });
});

describe('veto', () => {
  it('el vetado no vuelve a escribir, y no puede quitarse el veto', async () => {
    const { ana, beto, caro } = await mesa();
    await assertFails(beto.ref(`vetados/${SALA}/caro`).set(true));
    await assertFails(ana.ref(`vetados/${SALA}`).set('x'.repeat(5_000)));
    await assertFails(ana.ref(`vetados/${SALA}/beto`).set('x'));
    await assertSucceeds(ana.ref(`vetados/${SALA}/beto`).set(true));
    await assertFails(beto.ref(`vetados/${SALA}/beto`).remove());
    await assertFails(beto.ref(`vetados/${SALA}`).remove());
    await assertFails(beto.ref(`vetados/${SALA}`).get());
    await assertFails(beto.ref(`${subida('beto')}/m/1`).set({ n: 1, t: 'x' }));
    await assertFails(abrirEnlace(beto, 'beto', ENLACE_2));
    await assertSucceeds(beto.ref(subida('beto')).remove());
    await assertFails(abrirEnlace(beto, 'beto'));
    await assertSucceeds(caro.ref(`${subida('caro', ENLACE_2)}/m/1`).set({ n: 1, t: 'x' }));
  });
});

describe('topes contra el abuso', () => {
  it('no se veta una identidad inventada: hace falta que haya abierto algún enlace', async () => {
    const { ana } = await mesa();
    await assertFails(ana.ref(`vetados/${SALA}/inventada`).set(true));
    await assertFails(ana.ref(`vetados/${SALA}`).set({ beto: true, inventada: true }));
    await assertSucceeds(ana.ref(`vetados/${SALA}`).set({ beto: true, caro: true }));
  });

  it('el anuncio solo se renueva cada 4 s', async () => {
    const { ana } = await mesa();
    await assertSucceeds(ana.ref(`lobby/${SALA}`).set(anuncio()));
    await assertFails(ana.ref(`lobby/${SALA}`).set(anuncio({ n: 2 })));
    await sembrar({ [`lobby/${SALA}/ts`]: Date.now() - 4_500 });
    await assertSucceeds(ana.ref(`lobby/${SALA}`).set(anuncio({ n: 2 })));
  });

  it('solo se anuncia la sala que nombra el límite de la identidad', async () => {
    const { ana } = await mesa();
    await sembrar({ [`salas/${OTRA}`]: sala() });
    await assertFails(ana.ref(`lobby/${OTRA}`).set(anuncio()));
    await sembrar({ 'limites/ana/sala': { t: 1, c: OTRA } });
    await assertSucceeds(ana.ref(`lobby/${OTRA}`).set(anuncio()));
    await assertFails(ana.ref(`lobby/${SALA}`).set(anuncio()));
  });
});

describe('lobby', () => {
  it('solo anuncia el anfitrión de una sala que existe y está viva', async () => {
    const { ana, beto } = await mesa();
    await assertFails(beto.ref(`lobby/${SALA}`).set(anuncio()));
    await assertFails(beto.ref(`lobby/${OTRA}`).set(anuncio()));
    await assertFails(ana.ref(`lobby/${OTRA}`).set(anuncio()));
    await assertFails(ana.ref().update({ [`lobby/${SALA}`]: anuncio(), [`lobby/${OTRA}`]: anuncio() }));
    await assertSucceeds(ana.ref(`lobby/${SALA}`).set(anuncio()));
    await assertFails(beto.ref(`lobby/${SALA}`).remove());
    await assertFails(beto.ref(`lobby/${SALA}/n`).set(8));
    await sembrar({ [`salas/${SALA}/caida`]: 5 });
    await assertFails(ana.ref(`lobby/${SALA}`).set(anuncio()));
    await assertSucceeds(ana.ref(`lobby/${SALA}`).remove());
  });

  it('el anuncio tiene forma cerrada', async () => {
    const { ana } = await mesa();
    const malos = [
      { t: '' },
      { t: 'x'.repeat(61) },
      { u: 'America/Lima' },
      { n: 0 },
      { n: 9 },
      { n: 1.5 },
      { e: 'cerrada' },
      { k: 'no' },
      { ts: 5 },
      { clave: 'secreta' },
    ];
    for (const malo of malos) await assertFails(ana.ref(`lobby/${SALA}`).set(anuncio(malo)));
    const { k: _k, ...incompleto } = anuncio();
    await assertFails(ana.ref(`lobby/${SALA}`).set(incompleto));
  });

  it('solo se lee ordenado por ts y con 50 como máximo', async () => {
    const { beto } = await mesa();
    const lobby = () => beto.ref('lobby');
    await assertFails(lobby().get());
    await assertFails(lobby().orderByChild('ts').get());
    await assertFails(lobby().limitToLast(10).get());
    await assertFails(lobby().orderByChild('t').limitToLast(10).get());
    await assertFails(lobby().orderByChild('ts').limitToLast(51).get());
    await assertFails(lobby().orderByChild('ts').limitToFirst(10).get());
    await assertFails(beto.ref(`lobby/${SALA}`).get());
    await assertSucceeds(lobby().orderByChild('ts').limitToLast(50).get());
  });
});

describe('limpiezas al desconectarse', () => {
  it('las del anfitrión y del invitado se ejecutan y no dejan bandejas ni anuncios', async () => {
    await sembrar({
      [`salas/${SALA}`]: sala(),
      'limites/ana/sala': { t: 1, c: SALA },
      'limites/eva/enlace': { t: 1, r: `${SALA}/${ENLACE}` },
    });
    const ana = db('ana');
    const beto = db('beto');
    await assertSucceeds(ana.ref(`lobby/${SALA}`).set(anuncio()));
    await assertSucceeds(ana.ref(`vetados/${SALA}/eva`).set(true));
    await assertSucceeds(beto.ref(subida('beto')).onDisconnect().remove());
    await assertSucceeds(beto.ref(bajada('beto')).onDisconnect().remove());
    await assertSucceeds(abrirEnlace(beto, 'beto'));
    await assertSucceeds(ana.ref(`${bajada('beto')}/m/1`).set({ n: 1, t: 'x' }));
    await assertSucceeds(ana.ref(`salas/${SALA}/caida`).onDisconnect().set(AHORA));
    for (const ruta of ['haciaAnfitrion', 'haciaInvitado', 'lobby', 'vetados']) {
      await assertSucceeds(ana.ref(`${ruta}/${SALA}`).onDisconnect().remove());
    }
    beto.goOffline();
    await new Promise((r) => setTimeout(r, 1_000));
    expect(await leer(subida('beto'))).toBeNull();
    expect(await leer(bajada('beto'))).toBeNull();
    ana.goOffline();
    await new Promise((r) => setTimeout(r, 1_000));
    expect((await leer(`salas/${SALA}`)).caida).toEqual(expect.any(Number));
    for (const ruta of ['haciaAnfitrion', 'haciaInvitado', 'lobby', 'vetados']) expect(await leer(ruta)).toBeNull();
  });

  it('no se registra una limpieza sobre lo ajeno', async () => {
    const { caro } = await mesa();
    await assertFails(caro.ref(subida('beto')).onDisconnect().remove());
    await assertFails(caro.ref(`salas/${SALA}/caida`).onDisconnect().set(AHORA));
    await assertFails(caro.ref(`lobby/${SALA}`).onDisconnect().remove());
  });
});

describe('lobby con dos juegos', () => {
  const ponerAnuncio = async (extra: object) => {
    await env.clearDatabase();
    await sembrar({ [`salas/${SALA}`]: sala(), 'limites/ana/sala': { t: 1, c: SALA } });
    return db('ana').ref(`lobby/${SALA}`).set(anuncio(extra));
  };

  it('el anuncio sin juego es el de ¡Zas!: de 1 a 8 sentados', async () => {
    for (const n of [1, 8]) await assertSucceeds(ponerAnuncio({ n }));
    for (const n of [0, 9, 1.5]) await assertFails(ponerAnuncio({ n }));
  });

  it('un juego con `j` admite de 0 a 99 sentados', async () => {
    for (const n of [0, 6]) await assertSucceeds(ponerAnuncio({ n, j: 'bichos' }));
    for (const n of [-1, 100, 2.5]) await assertFails(ponerAnuncio({ n, j: 'bichos' }));
    // Los de Ocho locos y Ludo, con su cupo.
    await assertSucceeds(ponerAnuncio({ n: 8, j: 'ocholocos' }));
    await assertSucceeds(ponerAnuncio({ n: 4, j: 'ludo' }));
    for (const j of ['Otro juego', '', true]) await assertFails(ponerAnuncio({ j }));
  });
});
