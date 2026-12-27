import { goOffline, goOnline } from 'firebase/database';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { crearAnfitrion } from '../../src/sala/anfitrion';
import { Cliente } from '../../src/sala/cliente';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import { admin, cerrarSesiones, dormir, hasta, limpiar, nuevaSesion } from './apoyo';
beforeAll(limpiar);
afterAll(cerrarSesiones);
const reloj = () => performance.now();
it('con las reglas publicadas: pausa, entrada durante la pausa, regreso y cierre a propósito', async () => {
  const [ana, beto, caro] = [await nuevaSesion(), await nuevaSesion(), await nuevaSesion()];
  const a = await crearAnfitrion({ transport: crearTransporteFirebase(async () => ana!), categorias: CATEGORIAS, apodo: 'Ana', titulo: 'S', ubicacion: 'PE', enLobby: false });
  const entrar = (s: typeof ana, apodo: string) => new Cliente({ transport: crearTransporteFirebase(async () => s!), codigo: a.codigo, apodo });
  const b = entrar(beto, 'Beto');
  await hasta(() => b.vista().situacion === 'dentro', 'entra Beto');
  a.iniciar();
  await hasta(() => a.estado().partida?.fase === 'turno', 'turno');
  const id = a.estado().partida!.turno!.id;
  let t = reloj();
  goOffline(ana!.db);
  await hasta(() => b.vista().ausenteDesde !== null, 'Beto sabe que Ana salió');
  console.log('MEDIDA aviso de salida', Math.round(reloj() - t), 'ms');
  // Alguien nuevo durante la pausa no ve «no existe».
  const c = entrar(caro, 'Caro');
  await hasta(() => c.vista().ausenteDesde !== null, 'Caro espera');
  expect(c.vista()).toMatchObject({ situacion: 'reconectando', estado: null });
  await dormir(12_000);
  expect(a.estado().partida!.turno!.id).toBe(id);
  t = reloj();
  goOnline(ana!.db);
  await hasta(() => b.vista().situacion === 'dentro' && c.vista().situacion === 'dentro', 'vuelven los dos');
  console.log('MEDIDA regreso', Math.round(reloj() - t), 'ms');
  expect(a.estado().partida!.turno!.id).toBe(id);
  // Cierre a propósito con Beto fuera de la red.
  goOffline(beto!.db);
  await dormir(500);
  a.cerrar();
  await hasta(() => c.vista().situacion === 'terminado', 'Caro se entera');
  expect(c.vista().fin).toBe('anfitrion_salio');
  // El servidor nota tarde un corte viejo, con la página ya cerrada: solo cambia `caida`, la marca sigue.
  goOffline(ana!.db);
  await admin(`salas/${a.codigo}/caida`, 'PUT', Date.now() - 1_000);
  expect((await admin(`salas/${a.codigo}`)).cerrada).toBe(true);
  const tarde = entrar(await nuevaSesion(), 'Dani');
  await hasta(() => tarde.vista().situacion === 'terminado', 'quien llega ve que terminó, no una pausa');
  expect(tarde.vista().fallo).toBe('sala_inexistente');
  goOnline(beto!.db);
  await hasta(() => b.vista().situacion === 'terminado', 'Beto se entera al volver');
  expect(b.vista().fin).toBe('anfitrion_salio');
});

it('lo dejado dicho al cerrar lo cumple el servidor aunque de la página no salga nada más', async () => {
  const ana = await nuevaSesion();
  const anfitrionaje = await crearTransporteFirebase(async () => ana).abrir('CCCCCC');
  anfitrionaje.marcarCierre();
  await dormir(300);
  goOffline(ana.db);
  await hasta(async () => (await admin('salas/CCCCCC/caida')) !== null, 'queda caida');
  const sala = await admin('salas/CCCCCC');
  expect(sala.cerrada).toBe(true);
});
