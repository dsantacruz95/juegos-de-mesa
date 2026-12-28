// Fallos del relevo que encontró la revisión, con cortes de conexión de verdad.
import { signOut } from 'firebase/auth';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { crearAnfitrion as crearBichos, tomarAnfitrion as tomarBichos } from '../../src/juegos/bichos/red/anfitrion';
import { Cliente as ClienteBichos } from '../../src/juegos/bichos/red/cliente';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../../src/sala/anfitrion';
import { Cliente } from '../../src/sala/cliente';
import { sesionDe } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import { admin, dormir, hasta, limpiar } from './apoyo';
import { equipo, type Equipo } from './red-rota';

const equipos: Equipo[] = [];
const abiertos: (() => void)[] = [];
beforeAll(limpiar);
afterAll(async () => {
  for (const cerrar of abiertos) cerrar();
  await dormir(300);
  for (const e of equipos) await e.cerrar();
});

async function nuevo(cuenta: string) {
  const e = await equipo(cuenta);
  equipos.push(e);
  return e;
}
/** Como el transporte del sitio: sin sesión falla con `sin_cuenta`. */
const via = (e: Equipo) => crearTransporteFirebase(async () => sesionDe(e.acceso));
const dentro = (c: Cliente) => c.vista().situacion === 'dentro';
const dirige = (c: Cliente) => c.vista().anfitrion as Anfitrion | null;

function invitado(e: Equipo, codigo: string, apodo: string) {
  const cliente = new Cliente({ transport: via(e), codigo, apodo, dirigir: () => tomarAnfitrion(codigo, { transport: via(e) }) });
  abiertos.push(() => {
    dirige(cliente)?.cerrar();
    cliente.salir();
  });
  return cliente;
}

async function mesa(p: string) {
  const [ana, beto, caro] = [await nuevo(`${p}-ana`), await nuevo(`${p}-beto`), await nuevo(`${p}-caro`)] as const;
  const a = await crearAnfitrion({ transport: via(ana), categorias: CATEGORIAS, apodo: 'Ana', titulo: 'S', ubicacion: 'PE', enLobby: false });
  abiertos.push(() => a.cerrar());
  const b = invitado(beto, a.codigo, 'Beto');
  await hasta(() => dentro(b), 'entra Beto');
  const c = invitado(caro, a.codigo, 'Caro');
  await hasta(() => dentro(c), 'entra Caro');
  a.iniciar();
  await hasta(() => a.estado().partida?.fase === 'turno', 'turno');
  return { ana, beto, caro, a, b, c, codigo: a.codigo };
}

it('expulsar a quien creó la sala no impide que vuelva tras un corte', async () => {
  const m = await mesa('e1');
  m.ana.mudo();
  m.ana.darPorMuerto();
  await hasta(() => !!(dirige(m.b) ?? dirige(m.c)), 'relevo');
  const [nueva, suyo] = dirige(m.b) ? [dirige(m.b)!, m.beto] : [dirige(m.c)!, m.caro];
  await hasta(() => nueva.vista().senalActiva, 'activa');
  nueva.expulsar(m.a.anfitrionId);
  await hasta(async () => (await admin(`vetados/${m.codigo}/${m.ana.sesion.uid}`)) === true, 'queda vetada');
  const senal: boolean[] = [];
  nueva.observar((v) => senal.push(v.senalActiva));
  suyo.cortar();
  // Se cae y vuelve: con el emulador pueden pasar menos de 100 ms entre una cosa y la otra.
  await hasta(() => senal.includes(false) && senal.at(-1) === true, 'se cae y vuelve', 15_000);
  expect(await admin(`salas/${m.codigo}/caida`)).toBeNull();
}, 90_000);

it('un veto que las reglas rechazan no impide que la sala vuelva', async () => {
  const e = await nuevo('veto');
  const anfitrionaje = await via(e).abrir('DDDDDD');
  abiertos.push(() => anfitrionaje.cerrar());
  const senal: boolean[] = [];
  anfitrionaje.alCambiarSenal((activa) => senal.push(activa));
  anfitrionaje.vetar('una-cuenta-que-no-existe');
  e.cortar();
  await hasta(() => senal.at(-1) === true, 'vuelve', 15_000);
}, 40_000);

it('el corte tardío del equipo viejo no pausa la sala que ya dirige otro de la misma cuenta', async () => {
  const m = await mesa('m1');
  m.ana.mudo(); // se cierra la tapa
  await dormir(1_000);
  const celular = await nuevo('m1-ana');
  const nueva = await tomarAnfitrion(m.codigo, { transport: via(celular) });
  abiertos.push(() => nueva.cerrar());
  await hasta(() => dentro(m.b) && dentro(m.c) && !nueva.vista().faltan.length && nueva.vista().senalActiva, 'todos con el celular');
  const vistas: string[] = [];
  m.b.observar((v) => vistas.push(v.situacion));
  m.ana.darPorMuerto(); // el servidor cumple ahora lo que el portátil dejó dicho
  await dormir(3_000);
  expect((await admin(`salas/${m.codigo}`)).caida).toBeUndefined();
  expect(nueva.vista().senalActiva).toBe(true);
  expect(new Set(vistas)).not.toContain('reconectando');
}, 90_000);

it('tampoco la cierra si el equipo viejo había dejado dicho el cierre', async () => {
  const portatil = await nuevo('cierre');
  const viejo = await via(portatil).abrir('EEEEEE');
  viejo.guardar({ estado: '{}', sentados: [portatil.sesion.uid], relevo: 'solo' });
  viejo.marcarCierre();
  await dormir(500);
  portatil.mudo();
  const celular = await nuevo('cierre');
  const { anfitrionaje } = await via(celular).tomar('EEEEEE');
  abiertos.push(() => anfitrionaje.cerrar());
  await hasta(async () => (await admin('salas/EEEEEE/caida')) === null, 'la recupera');
  portatil.darPorMuerto();
  await dormir(1_000);
  const sala = await admin('salas/EEEEEE');
  expect([sala.cerrada, sala.caida]).toEqual([undefined, undefined]);
}, 40_000);

async function mesaBichos(p: string) {
  const [tele, celular, beto] = [await nuevo(`${p}-ana`), await nuevo(`${p}-ana`), await nuevo(`${p}-beto`)] as const;
  const a = await crearBichos({ transport: via(tele), apodo: null, segundos: 60, titulo: 'S', ubicacion: 'PE', enLobby: false });
  abiertos.push(() => a.cerrar());
  const entrar = (e: Equipo, apodo: string) => {
    const c = new ClienteBichos({ transport: via(e), codigo: a.codigo, apodo, dirigir: () => tomarBichos(a.codigo, { transport: via(e) }) });
    abiertos.push(() => {
      (c.vista().anfitrion as typeof a | null)?.cerrar();
      c.salir();
    });
    return c;
  };
  const [yo, b] = [entrar(celular, 'Ana'), entrar(beto, 'Beto')];
  await hasta(() => yo.vista().situacion === 'dentro' && b.vista().situacion === 'dentro', 'entran');
  return { tele, a, yo, b };
}

it.each([
  ['en la sala de espera', 'm2a', false],
  ['en plena partida', 'm2b', true],
])('un corte de un segundo de la tele %s no le quita el mando', async (_, p, jugando) => {
  const m = await mesaBichos(p);
  if (jugando) m.a.iniciar();
  await dormir(1_000);
  m.tele.cortar();
  await dormir(8_000);
  expect([m.yo.vista().anfitrion, m.b.vista().anfitrion]).toEqual([null, null]);
  expect(m.a.vista()).toMatchObject({ terminada: null, senalActiva: true });
}, 60_000);

it('quien dirige cierra sesión en otra pestaña: esta página deja de dirigir', async () => {
  const m = await mesa('m3');
  await signOut(m.ana.acceso.auth);
  await hasta(() => m.a.vista().terminada === 'relevada', 'suelta el mando', 10_000);
}, 60_000);

it('un invitado que cierra sesión sale con `sin_cuenta`', async () => {
  const m = await mesa('e3');
  await signOut(m.beto.acceso.auth);
  await hasta(() => m.b.vista().situacion === 'terminado', 'sale', 15_000);
  expect(m.b.vista().fallo).toBe('sin_cuenta');
}, 60_000);
