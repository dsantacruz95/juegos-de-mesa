// Sala con clave y 3 invitados: el adaptador real, contra los emuladores y con tiempo real.
import { goOffline, goOnline } from 'firebase/database';
import { isDeepStrictEqual } from 'node:util';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { LETRAS } from '../../src/juegos/zas/motor';
import { crearAnfitrion } from '../../src/sala/anfitrion';
import { Cliente } from '../../src/sala/cliente';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import type { Transport } from '../../src/sala/transporte/tipos';
import { admin, cerrarSesiones, descargado, dormir, hasta, limpiar, nuevaSesion } from './apoyo';

const CLAVE = 'clave-muy-secreta-917';
const recibidos: string[] = [];

beforeAll(limpiar);
afterAll(cerrarSesiones);

function espiado(sesion: Sesion): Transport {
  const real = crearTransporteFirebase(async () => sesion);
  return {
    abrir: (codigo) => real.abrir(codigo),
    unirse: async (codigo, corte) => {
      const enlace = await real.unirse(codigo, corte);
      return {
        identidad: enlace.identidad,
        enviar: (t) => enlace.enviar(t),
        cerrar: () => enlace.cerrar(),
        alCerrar: (f) => enlace.alCerrar(f),
        alRecibir: (f) =>
          enlace.alRecibir((t) => {
            recibidos.push(t);
            f(t);
          }),
      };
    },
  };
}

it('juega una ronda con reconexión, expulsión y caída del anfitrión', { timeout: 240_000 }, async () => {
  const deAna = await nuevaSesion();
  const anfitrion = await crearAnfitrion({
    transport: crearTransporteFirebase(async () => deAna),
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Sala de prueba',
    ubicacion: 'PE',
    clave: CLAVE,
    enLobby: true,
  });
  const entrar = (sesion: Sesion, apodo: string, clave?: string) =>
    new Cliente({ transport: espiado(sesion), codigo: anfitrion.codigo, apodo, clave });

  const sesiones = [await nuevaSesion(), await nuevaSesion(), await nuevaSesion()];
  const [beto, caro, dani] = [entrar(sesiones[0]!, 'Beto', CLAVE), entrar(sesiones[1]!, 'Caro', CLAVE), entrar(sesiones[2]!, 'Dani')];
  const todos = [beto, caro, dani] as const;

  await hasta(() => dani.vista().situacion === 'rechazado', 'sin clave no entra');
  expect(dani.vista()).toMatchObject({ estado: null, rechazo: { motivo: 'clave_requerida' } });
  dani.reintentarEntrada({ clave: CLAVE });
  await hasta(() => todos.every((c) => c.vista().situacion === 'dentro'), 'entran los tres');

  const antes = descargado();
  const primerMensaje = recibidos.length;
  expect(anfitrion.iniciar()).toBeNull();
  const partida = () => anfitrion.estado().partida!;
  const alDia = () =>
    todos.filter((c) => c.vista().situacion === 'dentro').every((c) => isDeepStrictEqual(c.vista().estado, anfitrion.estado()));

  let palabras = 0;
  async function jugarTurno(): Promise<void> {
    await hasta(() => partida().turno !== null && !partida().votacion, 'hay turno');
    const turno = partida().turno!;
    const palabra = `${LETRAS.find((l) => partida().letras[l] === null)}x${palabras++}`;
    const cliente = todos.find((c) => c.vista().jugadorId === turno.jugadorId);
    if (cliente) {
      await hasta(() => cliente.vista().estado?.partida?.turno?.id === turno.id, 'el invitado ve su turno');
      cliente.jugar(turno.id, palabra);
    } else anfitrion.jugar(turno.id, palabra);
    await hasta(() => partida().turno?.id !== turno.id, 'la palabra entra');
  }
  for (let i = 0; i < 4; i++) await jugarTurno();

  // Impugnación y voto por la red.
  const jugada = partida().jugadas.at(-1)!;
  const votantes = todos.filter((c) => c.vista().jugadorId !== jugada.autorId);
  votantes[0]!.impugnar(jugada.id);
  await hasta(() => votantes.every((c) => c.vista().estado?.partida?.votacion), 'todos ven la votación');
  for (const cliente of votantes) cliente.votar(partida().votacion!.id, true);
  if (jugada.autorId !== anfitrion.anfitrionId) anfitrion.votar(partida().votacion!.id, true);
  await hasta(() => partida().votacion === null, 'se cierra la votación');
  await hasta(alDia, 'todos con el mismo estado');

  // Reconexión: Beto pierde la red y vuelve a su asiento.
  const idBeto = beto.vista().jugadorId!;
  goOffline(sesiones[0]!.db);
  await hasta(() => anfitrion.estado().jugadores.find((j) => j.id === idBeto)!.conectado === false, 'se ve desconectado');
  goOnline(sesiones[0]!.db);
  await hasta(() => beto.vista().situacion === 'dentro' && anfitrion.estado().jugadores.find((j) => j.id === idBeto)!.conectado, 'vuelve');
  expect(beto.vista().jugadorId).toBe(idBeto);

  // Expulsión: Caro queda vetada aunque pruebe con otro asiento.
  const idCaro = caro.vista().jugadorId!;
  anfitrion.expulsar(idCaro);
  await hasta(() => caro.vista().situacion === 'terminado', 'recibe el fin');
  expect(caro.vista().fin).toBe('expulsado');
  await dormir(2_200);
  const otraCaro = entrar(sesiones[1]!, 'Caro', CLAVE);
  await hasta(() => otraCaro.vista().situacion === 'terminado', 'no vuelve');
  expect(otraCaro.vista().fallo).toBe('vetado');

  // La ronda termina: los invitados dejan vencer su turno y Ana responde.
  for (let ultimo = 0; partida().fase !== 'finRonda'; await dormir(100)) {
    const turno = partida().turno;
    if (turno && turno.jugadorId === anfitrion.anfitrionId && turno.id !== ultimo) {
      ultimo = turno.id;
      anfitrion.jugar(turno.id, `${LETRAS.find((l) => partida().letras[l] === null)}x${palabras++}`);
    }
  }
  expect(partida().ganadorId).toBe(anfitrion.anfitrionId);
  await hasta(alDia, 'todos ven el final');

  const mensajes = recibidos.slice(primerMensaje);
  const carga = mensajes.reduce((suma, t) => suma + Buffer.byteLength(t), 0);
  console.log(`CONSUMO ronda de 4: ${descargado() - antes} B descargados; ${mensajes.length} mensajes a invitados con ${carga} B de carga`);
  const difundido = recibidos.join('\n');
  expect(difundido).not.toContain(CLAVE);
  for (const cliente of todos) expect(difundido).not.toContain(cliente.secreto);
  expect(JSON.stringify(await admin(''))).not.toContain(CLAVE);

  // Caída del anfitrión: los invitados esperan, vuelven con él y el cierre a propósito los termina.
  const idDani = dani.vista().jugadorId;
  goOffline(deAna.db);
  await hasta(() => beto.vista().ausenteDesde !== null && dani.vista().ausenteDesde !== null, 'lo notan');
  expect(beto.vista().situacion).toBe('reconectando');
  expect((await admin(`salas/${anfitrion.codigo}`)).caida).toEqual(expect.any(Number));
  expect(await admin('haciaAnfitrion')).toBeNull();
  expect(await admin('haciaInvitado')).toBeNull();
  goOnline(deAna.db);
  await hasta(() => beto.vista().situacion === 'dentro' && dani.vista().situacion === 'dentro', 'vuelven');
  expect(beto.vista().jugadorId).toBe(idBeto);
  expect(dani.vista().jugadorId).toBe(idDani);
  anfitrion.cerrar();
  await hasta(() => beto.vista().situacion === 'terminado' && dani.vista().situacion === 'terminado', 'reciben el fin');
  expect(beto.vista().fin).toBe('anfitrion_salio');
  await dormir(3_500);
  const sala = await admin(`salas/${anfitrion.codigo}`);
  expect(sala.caida).toBe(sala.creada);
  expect(await admin('haciaAnfitrion')).toBeNull();
  expect(await admin('haciaInvitado')).toBeNull();
});
