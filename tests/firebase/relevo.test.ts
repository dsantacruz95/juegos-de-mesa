// El relevo entero contra los emuladores, con las reglas de verdad.
import { goOffline, goOnline } from 'firebase/database';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../../src/sala/anfitrion';
import { Cliente } from '../../src/sala/cliente';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import type { TransporteConRelevo } from '../../src/sala/transporte/tipos';
import { admin, cerrarSesiones, dormir, hasta, limpiar, nuevaSesion } from './apoyo';

beforeAll(limpiar);
const abiertos: (() => void)[] = [];
afterAll(async () => {
  for (const cerrar of abiertos) cerrar();
  await cerrarSesiones();
});

const CLAVE = 'clave-de-los-viernes';
const reloj = () => performance.now();
const via = (sesion: Sesion) => crearTransporteFirebase(async () => sesion);
let mesas = 0;

/** Como una pestaña congelada con la conexión abierta: no contesta ni guarda, y el servidor no lo nota. */
function congelable(real: TransporteConRelevo) {
  const estado = { congelado: false };
  const transport: TransporteConRelevo = {
    ...real,
    abrir: async (codigo) => {
      const a = await real.abrir(codigo);
      return {
        ...a,
        guardar: (copia) => !estado.congelado && a.guardar(copia),
        alConectar: (f) =>
          a.alConectar((enlace) =>
            f({
              identidad: enlace.identidad,
              enviar: (t) => !estado.congelado && enlace.enviar(t),
              alRecibir: (g) => enlace.alRecibir((t) => !estado.congelado && g(t)),
              alCerrar: (g) => enlace.alCerrar(g),
              cerrar: () => enlace.cerrar(),
            }),
          ),
      };
    },
  };
  return { transport, estado };
}

function invitado(sesion: Sesion, codigo: string, apodo: string) {
  const cliente = new Cliente({
    transport: via(sesion),
    codigo,
    apodo,
    clave: CLAVE,
    dirigir: () => tomarAnfitrion(codigo, { transport: via(sesion) }),
  });
  abiertos.push(() => {
    (cliente.vista().anfitrion as Anfitrion | null)?.cerrar();
    cliente.salir();
  });
  return cliente;
}
const dirige = (c: Cliente) => c.vista().anfitrion as Anfitrion | null;
const dentro = (c: Cliente) => c.vista().situacion === 'dentro';

async function mesa(transporte?: (sesion: Sesion) => TransporteConRelevo) {
  const n = ++mesas;
  const cuentas = [`ana${n}`, `beto${n}`, `caro${n}`] as const;
  const [ana, beto, caro] = [await nuevaSesion(cuentas[0]), await nuevaSesion(cuentas[1]), await nuevaSesion(cuentas[2])];
  const a = await crearAnfitrion({
    transport: transporte?.(ana) ?? via(ana),
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Los viernes',
    ubicacion: 'PE',
    clave: CLAVE,
    enLobby: false,
  });
  abiertos.push(() => a.cerrar());
  const b = invitado(beto, a.codigo, 'Beto');
  await hasta(() => dentro(b), 'entra Beto');
  const c = invitado(caro, a.codigo, 'Caro');
  await hasta(() => dentro(c), 'entra Caro');
  return { a, b, c, ana, beto, caro, cuentas, codigo: a.codigo };
}

async function empezar(a: Anfitrion) {
  a.iniciar();
  await hasta(() => a.estado().partida?.fase === 'turno', 'turno');
}
const puntos = (a: Anfitrion) => a.estado().jugadores.map((j) => [j.id, j.apodo, j.puntos]);
const turno = (a: Anfitrion) => a.estado().partida!.turno!;

it('cae quien dirige: otro toma el mando, y al volver no lo recupera ni altera nada', async () => {
  const { a, b, c, ana, beto, caro, codigo } = await mesa();
  const expulsable = await nuevaSesion(`dani${mesas}`);
  const d = invitado(expulsable, codigo, 'Dani');
  await hasta(() => dentro(d), 'entra Dani');
  a.expulsar(d.vista().jugadorId!);
  await empezar(a);
  const antes = { id: turno(a).id, de: turno(a).jugadorId, puntos: puntos(a) };
  // La copia no lleva la clave, y nadie más que quien dirige la lee.
  expect(await admin(`guardadas/${codigo}/e`)).not.toContain(CLAVE);

  let t = reloj();
  goOffline(ana.db);
  await hasta(() => dirige(b) !== null || dirige(c) !== null, 'toma el mando');
  const mando = reloj() - t;
  const [nuevo, sesion, otro] = dirige(b) ? [dirige(b)!, beto, c] : [dirige(c)!, caro, b];
  await hasta(() => dentro(otro) && !nuevo.vista().faltan.length, 'todos jugando');
  console.log(`MEDIDA cierre: mando ${Math.round(mando)} ms, todos jugando ${Math.round(reloj() - t)} ms`);
  expect(mando).toBeLessThan(10_000);
  expect({ id: turno(nuevo).id, de: turno(nuevo).jugadorId, puntos: puntos(nuevo) }).toEqual(antes);
  expect((await admin(`salas/${codigo}`)).anfitrion).toBe(sesion.uid);

  goOnline(ana.db);
  await hasta(() => a.vista().terminada === 'relevada', 'la página vieja se entera');
  const vuelve = invitado(ana, codigo, 'Ana');
  await hasta(() => dentro(vuelve), 'entra como jugadora');
  expect(vuelve.vista().jugadorId).toBe(a.anfitrionId);
  a.cerrar();
  await dormir(1_500);
  expect(dirige(vuelve)).toBeNull();
  expect(nuevo.vista().terminada).toBeNull();
  expect((await admin(`salas/${codigo}`)).cerrada).toBeUndefined();

  // El expulsado sigue fuera y la clave sigue valiendo.
  const insiste = invitado(expulsable, codigo, 'Dani');
  await hasta(() => insiste.vista().situacion === 'terminado', 'rechazado');
  expect(insiste.vista().fallo).toBe('vetado');
}, 90_000);

it('dos que lo intentan a la vez: dirige uno solo', async () => {
  const { a, b, c, ana, codigo } = await mesa();
  await empezar(a);
  goOffline(ana.db);
  await hasta(() => b.vista().ausenteDesde !== null && c.vista().ausenteDesde !== null, 'lo notan');
  await dormir(4_300);
  await Promise.all([b.dirigir(), c.dirigir()]);
  await dormir(2_000);
  expect([dirige(b), dirige(c)].filter(Boolean)).toHaveLength(1);
  const sala = await admin(`salas/${codigo}`);
  expect(sala.caida).toBeUndefined();
  await hasta(() => dentro(dirige(b) ? c : b), 'el otro sigue de jugador');
}, 60_000);

it('congelada con la conexión abierta: otro toma el mando antes de un minuto, y al revivir no pisa nada', async () => {
  let congelado = { congelado: false };
  const { a, b, c, codigo } = await mesa((sesion) => {
    const roto = congelable(via(sesion));
    congelado = roto.estado;
    return roto.transport;
  });
  await empezar(a);
  const antes = puntos(a);
  const t = reloj();
  congelado.congelado = true;
  await hasta(() => dirige(b) !== null || dirige(c) !== null, 'toma el mando', 70_000);
  console.log(`MEDIDA congelada: mando ${Math.round(reloj() - t)} ms`);
  expect(reloj() - t).toBeLessThan(60_000);
  const nuevo = dirige(b) ?? dirige(c)!;
  congelado.congelado = false;
  await hasta(() => a.vista().terminada === 'relevada', 'la página vieja se entera');
  expect(puntos(nuevo)).toEqual(antes);
  // El nuevo quita la marca cuando termina de recuperar la sala.
  await hasta(async () => (await admin(`salas/${codigo}/caida`)) === null, 'la sala vuelve a estar viva');
}, 120_000);

it('la misma cuenta desde otro equipo: un jugador muda su asiento y quien creó retoma más tarde', async () => {
  const { a, b, c, ana, cuentas, codigo } = await mesa();
  await empezar(a);
  const idBeto = b.vista().jugadorId;
  const otroBeto = invitado(await nuevaSesion(cuentas[1]), codigo, 'Beto en la tablet');
  await hasta(() => dentro(otroBeto), 'muda el asiento');
  expect(otroBeto.vista().jugadorId).toBe(idBeto);
  await hasta(() => b.vista().situacion === 'terminado', 'el anterior se entera');
  expect(b.vista().fin).toBe('abierto_en_otra_pestana');
  otroBeto.salir();
  c.salir();
  await dormir(500);

  const antes = { id: turno(a).id, puntos: puntos(a) };
  goOffline(ana.db);
  await hasta(async () => (await admin(`salas/${codigo}/caida`)) !== null, 'queda en pausa');
  // Como si hubieran pasado 40 minutos.
  await admin(`salas/${codigo}/caida`, 'PUT', Date.now() - 2_400_000);
  const tele = via(await nuevaSesion(cuentas[0]));
  const guardada = (await tele.guardada())!;
  expect(guardada.codigo).toBe(codigo);
  expect(guardada.hasta! - Date.now()).toBeLessThan(1_200_000 + 5_000);
  const t = reloj();
  const nueva = await tomarAnfitrion(guardada.codigo, { transport: tele });
  abiertos.push(() => nueva.cerrar());
  console.log(`MEDIDA retomar: ${Math.round(reloj() - t)} ms`);
  expect(nueva.anfitrionId).toBe(a.anfitrionId);
  expect({ id: turno(nueva).id, puntos: puntos(nueva) }).toEqual(antes);
  await hasta(async () => (await admin(`salas/${codigo}/caida`)) === null, 'la sala vuelve a estar viva');

  nueva.cerrar();
  await hasta(async () => (await admin(`guardadas/${codigo}`)) === null, 'se borra la copia');
  expect((await admin(`salas/${codigo}`)).cerrada).toBe(true);
  expect(await tele.guardada()).toBeNull();
}, 60_000);

it('terminar la sala guardada sin retomarla: nadie vuelve, y una cuenta sin sala no tiene nada guardado', async () => {
  const { a, b, ana, beto, cuentas, codigo } = await mesa();
  expect(await via(beto).guardada()).toBeNull();
  const tele = via(await nuevaSesion(cuentas[0]));
  expect(await tele.guardada()).toEqual({ codigo, hasta: null, version: 3 });
  await tele.descartar(codigo);
  await hasta(() => a.vista().terminada !== null, 'quien dirigía se entera');
  await hasta(() => b.vista().situacion === 'terminado', 'los demás también');
  expect(b.vista().fin).toBe('anfitrion_salio');
  expect(await admin(`guardadas/${codigo}`)).toBeNull();
  expect(await via(ana).guardada()).toBeNull();
}, 60_000);
