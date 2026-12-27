// Partida corta de BICHOS con tablero, por el adaptador real y contra los emuladores.
import { get, ref } from 'firebase/database';
import { isDeepStrictEqual } from 'node:util';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { crearAnfitrion, type Anfitrion } from '../../src/juegos/bichos/red/anfitrion';
import { Cliente } from '../../src/juegos/bichos/red/cliente';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import { admin, cerrarSesiones, hasta, limpiar, nuevaSesion } from './apoyo';

beforeAll(limpiar);
afterAll(cerrarSesiones);

const transporte = (sesion: Sesion) => crearTransporteFirebase(async () => sesion);

/** Lo que este destinatario debería tener en pantalla. */
const vistaDe = (a: Anfitrion, para: string | null) =>
  (a as unknown as { vistaDe(p: string | null): unknown }).vistaDe(para);

it('juega unos turnos con tablero y nadie puede leer la bandeja ajena', { timeout: 120_000 }, async () => {
  const delTablero = await nuevaSesion();
  const tablero = await crearAnfitrion({
    transport: transporte(delTablero),
    segundos: null,
    apodo: null,
    titulo: 'Bichos de prueba',
    ubicacion: 'PE',
    enLobby: false,
  });
  const sesiones = [await nuevaSesion(), await nuevaSesion(), await nuevaSesion()];
  const entrar = (sesion: Sesion, apodo: string, mirar?: boolean) =>
    new Cliente({ transport: transporte(sesion), codigo: tablero.codigo, apodo, mirar });
  const [ana, beto] = [entrar(sesiones[0]!, 'Ana'), entrar(sesiones[1]!, 'Beto')];
  const miron = entrar(sesiones[2]!, '', true);
  const todos = [ana, beto, miron];
  await hasta(() => todos.every((c) => c.vista().situacion === 'dentro'), 'entran los tres');

  expect(tablero.iniciar()).toBeNull();
  const alDia = () => todos.every((c) => isDeepStrictEqual(c.vista().estado, vistaDe(tablero, c.vista().jugadorId)));
  await hasta(alDia, 'ven el reparto');
  expect(ana.vista().estado!.mano).toHaveLength(3);
  expect(miron.vista().estado!.mano).toBeNull();
  expect(tablero.estado().mano).toBeNull();

  for (let turnos = 0; turnos < 6; turnos++) {
    const turno = tablero.estado().partida!.turno!;
    const quien = [ana, beto].find((c) => c.vista().jugadorId === turno.jugadorId)!;
    quien.descartar(turno.id, [quien.vista().estado!.mano![0]!]);
    await hasta(() => tablero.estado().partida!.turno!.id !== turno.id, 'la jugada entra');
    await hasta(alDia, 'todos al día');
  }

  // El nombre del enlace de Ana, tomado con permisos de dueño.
  const [enlace] = Object.keys(await admin(`haciaAnfitrion/${tablero.codigo}/${sesiones[0]!.uid}`));
  const bandeja = (lector: Sesion) =>
    get(ref(lector.db, `haciaInvitado/${tablero.codigo}/${sesiones[0]!.uid}/${enlace}`));
  // Control: su dueña sí puede, así que el rechazo a los demás no es por una ruta mal escrita.
  await expect(bandeja(sesiones[0]!)).resolves.toBeDefined();
  for (const lector of [sesiones[1]!, sesiones[2]!, delTablero]) {
    await expect(bandeja(lector)).rejects.toThrow(/permission denied/i);
  }

  tablero.cerrar();
  await hasta(() => todos.every((c) => c.vista().situacion === 'terminado'), 'se enteran del cierre');
});
