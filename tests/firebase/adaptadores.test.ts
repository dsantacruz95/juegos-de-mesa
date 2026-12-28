import { goOffline, goOnline } from 'firebase/database';
import { afterAll, beforeEach, expect, it } from 'vitest';
import { crearDirectorioFirebase } from '../../src/sala/directorio/firebase';
import type { AnuncioSala, EstadoServicio } from '../../src/sala/directorio/tipos';
import type { Sesion } from '../../src/sala/firebase/sesion';
import { crearTransporteFirebase } from '../../src/sala/transporte/firebase';
import type { Anfitrionaje, Enlace } from '../../src/sala/transporte/tipos';
import { admin, cerrarSesiones, descargado, dormir, hasta, limpiar, nuevaSesion } from './apoyo';

beforeEach(limpiar);
afterAll(cerrarSesiones);

const transporte = (sesion: Sesion) => crearTransporteFirebase(async () => sesion);
const unirse = (sesion: Sesion, codigo: string) => transporte(sesion).unirse(codigo, new AbortController().signal);

interface Extremo {
  enlace: Enlace;
  recibido: string[];
  cerrado: boolean;
}
function oir(enlace: Enlace): Extremo {
  const extremo: Extremo = { enlace, recibido: [], cerrado: false };
  enlace.alRecibir((t) => extremo.recibido.push(t));
  enlace.alCerrar(() => (extremo.cerrado = true));
  return extremo;
}

async function abrirSala(codigo: string) {
  const sesion = await nuevaSesion();
  const anfitrionaje: Anfitrionaje = await transporte(sesion).abrir(codigo);
  const enlaces: Extremo[] = [];
  const senal: boolean[] = [];
  anfitrionaje.alConectar((e) => enlaces.push(oir(e)));
  anfitrionaje.alCambiarSenal((a) => senal.push(a));
  return { sesion, anfitrionaje, enlaces, senal };
}

async function invitar(sala: Awaited<ReturnType<typeof abrirSala>>, codigo: string, sesion?: Sesion) {
  const antes = sala.enlaces.length;
  const propia = sesion ?? (await nuevaSesion());
  const invitado = oir(await unirse(propia, codigo));
  await hasta(() => sala.enlaces.length > antes, 'el anfitrión recibe el enlace');
  return { sesion: propia, invitado, anfitrion: sala.enlaces.at(-1)! };
}

const sinBandejas = async () => (await admin('haciaAnfitrion')) === null && (await admin('haciaInvitado')) === null;

it('las pruebas no pueden salir del equipo', async () => {
  await expect(fetch('https://example.com')).rejects.toThrow();
});

it('abre, detecta códigos ocupados o inexistentes y entrega en orden en ambos sentidos', async () => {
  const sala = await abrirSala('AAAAAA');
  await expect(transporte(await nuevaSesion()).abrir('AAAAAA')).rejects.toBe('codigo_ocupado');
  await expect(transporte(sala.sesion).abrir('AAAAAA')).rejects.toBe('codigo_ocupado');
  await expect(unirse(await nuevaSesion(), 'ZZZZZZ')).rejects.toBe('sala_inexistente');

  const { sesion, invitado, anfitrion } = await invitar(sala, 'AAAAAA');
  expect(anfitrion.enlace.identidad).toBe(sesion.uid);
  // Más mensajes que ranuras, en tandas que el lector alcanza a vaciar.
  const esperado: string[] = [];
  for (let tanda = 0; tanda < 4; tanda++) {
    for (let i = 0; i < 20; i++) {
      esperado.push(`m${esperado.length}`);
      invitado.enlace.enviar(esperado.at(-1)!);
      anfitrion.enlace.enviar(esperado.at(-1)!);
    }
    await hasta(() => anfitrion.recibido.length === esperado.length && invitado.recibido.length === esperado.length, 'llegan');
  }
  expect(anfitrion.recibido).toEqual(esperado);
  expect(invitado.recibido).toEqual(esperado);
  await dormir(300);
  expect(await admin(`haciaAnfitrion/AAAAAA/${sesion.uid}`)).toMatchObject({});
  expect(JSON.stringify(await admin('haciaInvitado'))).not.toContain('"t"');
  sala.anfitrionaje.cerrar();
});

it('una segunda sala de la misma identidad espera el límite de 10 s', async () => {
  const sesion = await nuevaSesion();
  const inicio = Date.now();
  const una = await transporte(sesion).abrir('AAAAAA');
  const otra = await transporte(sesion).abrir('BBBBBB');
  expect(Date.now() - inicio).toBeGreaterThanOrEqual(9_000);
  una.cerrar();
  otra.cerrar();
});

it('si la ranura siguiente sigue ocupada, el enlace se da por caído', async () => {
  const sala = await abrirSala('AAAAAA');
  const { sesion, invitado, anfitrion } = await invitar(sala, 'AAAAAA');
  const [enlace] = Object.keys(await admin(`haciaAnfitrion/AAAAAA/${sesion.uid}`));
  // Un mensaje sin leer en la ranura 1: el lector espera el número 1 y este es otro.
  await admin(`haciaAnfitrion/AAAAAA/${sesion.uid}/${enlace}/m/1`, 'PUT', { n: 33, t: 'sin leer' });
  invitado.enlace.enviar('no cabe');
  await hasta(() => invitado.cerrado && anfitrion.cerrado, 'se cae el enlace');
  expect(anfitrion.recibido).toEqual([]);
  sala.anfitrionaje.cerrar();
});

it('al cerrar llega lo último enviado y no quedan bandejas', async () => {
  const sala = await abrirSala('AAAAAA');
  const uno = await invitar(sala, 'AAAAAA');
  uno.invitado.enlace.enviar('salir');
  uno.invitado.enlace.cerrar();
  await hasta(() => uno.anfitrion.cerrado, 'el anfitrión lo nota');
  expect(uno.anfitrion.recibido).toEqual(['salir']);
  expect(uno.invitado.cerrado).toBe(false);

  const dos = await invitar(sala, 'AAAAAA');
  dos.anfitrion.enlace.enviar('adiós');
  dos.anfitrion.enlace.cerrar();
  await hasta(() => dos.invitado.cerrado, 'el invitado lo nota');
  expect(dos.invitado.recibido).toEqual(['adiós']);
  await dormir(3_500);
  expect(await sinBandejas()).toBe(true);

  await invitar(sala, 'AAAAAA');
  sala.anfitrionaje.cerrar();
  await dormir(3_500);
  // Solo quedan la sala marcada como caída y los límites.
  const todo = await admin('');
  expect(Object.keys(todo).sort()).toEqual(['limites', 'salas']);
  expect(todo.salas.AAAAAA.caida).toEqual(expect.any(Number));
});

it('el vetado no escribe ni vuelve a entrar', async () => {
  const sala = await abrirSala('AAAAAA');
  const { sesion, invitado, anfitrion } = await invitar(sala, 'AAAAAA');
  sala.anfitrionaje.vetar(sesion.uid);
  await dormir(300);
  invitado.enlace.enviar('sigo aquí');
  await hasta(() => invitado.cerrado, 'su escritura se rechaza');
  expect(anfitrion.recibido).toEqual([]);
  await dormir(2_200);
  await expect(unirse(sesion, 'AAAAAA')).rejects.toBe('vetado');
  sala.anfitrionaje.cerrar();
});

it('si un invitado pierde la conexión, el servidor borra sus bandejas y el anfitrión lo nota', async () => {
  const sala = await abrirSala('AAAAAA');
  const { sesion, invitado, anfitrion } = await invitar(sala, 'AAAAAA');
  goOffline(sesion.db);
  await hasta(() => anfitrion.cerrado && invitado.cerrado, 'ambos lo notan');
  expect(await sinBandejas()).toBe(true);
  goOnline(sesion.db);
  await dormir(2_200);
  const vuelta = await invitar(sala, 'AAAAAA', sesion);
  vuelta.invitado.enlace.enviar('volví');
  await hasta(() => vuelta.anfitrion.recibido.length === 1, 'llega');
  sala.anfitrionaje.cerrar();
});

it('si el anfitrión cae, la sala queda protegida y al volver renueva sus limpiezas y vetos', async () => {
  const sala = await abrirSala('AAAAAA');
  const vetado = await invitar(sala, 'AAAAAA');
  sala.anfitrionaje.vetar(vetado.sesion.uid);
  vetado.anfitrion.enlace.cerrar();
  const { invitado } = await invitar(sala, 'AAAAAA');

  for (let vez = 0; vez < 2; vez++) {
    goOffline(sala.sesion.db);
    await hasta(async () => (await admin('salas/AAAAAA/caida')) !== null, 'queda caida');
    await expect(unirse(await nuevaSesion(), 'AAAAAA')).rejects.toEqual({ pausadaHace: expect.any(Number), mia: false, relevo: null });
    await expect(transporte(await nuevaSesion()).abrir('AAAAAA')).rejects.toBe('codigo_ocupado');
    // Los vetos no se borran con el corte: los conserva la sala.
    expect(await admin(`vetados/AAAAAA/${vetado.sesion.uid}`)).toBe(true);
    goOnline(sala.sesion.db);
    await hasta(async () => (await admin('salas/AAAAAA/caida')) === null, 'se recupera');
    await hasta(() => sala.senal.at(-1) === true, 'avisa que hay señal');
    expect(await admin(`vetados/AAAAAA/${vetado.sesion.uid}`)).toBe(true);
  }
  expect(invitado.cerrado).toBe(true);
  expect(sala.senal).toEqual([false, true, false, true]);
  const otra = await invitar(sala, 'AAAAAA');
  otra.invitado.enlace.enviar('hola');
  await hasta(() => otra.anfitrion.recibido.length === 1, 'llega');
  sala.anfitrionaje.cerrar();
});

const anuncio: AnuncioSala = {
  codigo: 'AAAAAA',
  titulo: 'Sala de Ana',
  ubicacion: 'PE',
  jugadores: 1,
  fase: 'esperando',
  conClave: true,
};

it('el lobby publica, frena los cambios seguidos, retira y oculta lo no confiable', async () => {
  const sala = await abrirSala('AAAAAA');
  const directorio = crearDirectorioFirebase(async () => sala.sesion);
  const visita = await nuevaSesion();
  let salas: AnuncioSala[] = [];
  let servicio: EstadoServicio = 'conectando';
  const dejar = crearDirectorioFirebase(async () => visita).observar((s, e) => ([salas, servicio] = [s, e]));

  const visibles: boolean[] = [];
  const publicacion = directorio.publicar(anuncio);
  publicacion.alCambiar((v) => visibles.push(v));
  await hasta(() => salas.length === 1, 'aparece');
  expect([salas, servicio]).toEqual([[anuncio], 'activo']);

  const inicio = Date.now();
  publicacion.actualizar({ ...anuncio, jugadores: 3 });
  await hasta(() => salas[0]!.jugadores === 3, 'se actualiza');
  expect(Date.now() - inicio).toBeGreaterThanOrEqual(3_500);

  // Quien no es anfitrión no lo consigue.
  const ajeno: boolean[] = [];
  const falso = crearDirectorioFirebase(async () => visita).publicar({ ...anuncio, titulo: 'Robada' });
  falso.alCambiar((v) => ajeno.push(v));
  await hasta(() => ajeno.length > 0, 'se rechaza');
  falso.retirar();
  expect(ajeno).toEqual([false]);
  expect(salas[0]!.titulo).toBe('Sala de Ana');

  // Lo que se cuele en la base se filtra al leer; lo que nadie renueva se oculta.
  const bueno = { t: 'Ok', u: 'CL', n: 2, e: 'jugando', k: false, ts: Date.now() - 1_000 };
  await admin('lobby/BBBBBB', 'PUT', bueno);
  await admin('lobby/CCCCCC', 'PUT', { ...bueno, ts: Date.now() - 301_000 });
  await admin('lobby/DDDDDD', 'PUT', { ...bueno, t: '\u202e\u200b' });
  await admin('lobby/EEEEEE', 'PUT', { ...bueno, u: 'XX' });
  await admin('lobby/corto', 'PUT', bueno);
  await hasta(() => salas.some((s) => s.codigo === 'BBBBBB'), 'llega la ajena');
  await dormir(300);
  expect(salas.map((s) => s.codigo)).toEqual(['AAAAAA', 'BBBBBB']);

  publicacion.retirar();
  await hasta(() => !salas.some((s) => s.codigo === 'AAAAAA'), 'se retira');
  expect(visibles).toEqual([true]);
  dejar();
  sala.anfitrionaje.cerrar();
});

it('si el anfitrión cae, la sala sigue en el lobby en pausa hasta que vuelve', async () => {
  const sala = await abrirSala('AAAAAA');
  const visita = await nuevaSesion();
  let salas: AnuncioSala[] = [];
  const dejar = crearDirectorioFirebase(async () => visita).observar((s) => (salas = s));
  const publicacion = crearDirectorioFirebase(async () => sala.sesion).publicar(anuncio);
  await hasta(() => salas.length === 1, 'publicado');
  goOffline(sala.sesion.db);
  await hasta(() => salas[0]?.enPausa === true, 'en pausa');
  expect(salas).toEqual([{ ...anuncio, enPausa: true }]);
  goOnline(sala.sesion.db);
  await hasta(() => salas.length === 1 && !salas[0]!.enPausa, 'vuelve');
  publicacion.retirar();
  sala.anfitrionaje.cerrar();
  await hasta(() => salas.length === 0, 'se cierra');
  dejar();
});

it('en pausa caduca como cualquiera, y si venció la repone quien vuelve', async () => {
  const sala = await abrirSala('AAAAAA');
  const visita = await nuevaSesion();
  let salas: AnuncioSala[] = [];
  const dejar = crearDirectorioFirebase(async () => visita).observar((s) => (salas = s));
  const publicacion = crearDirectorioFirebase(async () => sala.sesion).publicar(anuncio);
  await hasta(() => salas.length === 1, 'publicado');
  goOffline(sala.sesion.db);
  await hasta(() => salas[0]?.enPausa === true, 'en pausa');
  await admin('lobby/AAAAAA/ts', 'PUT', Date.now() - 301_000);
  await hasta(() => salas.length === 0, 'caduca');
  goOnline(sala.sesion.db);
  await hasta(() => salas.length === 1 && !salas[0]!.enPausa, 'vuelve', 10_000);
  publicacion.retirar();
  sala.anfitrionaje.cerrar();
  dejar();
});

it('una sala terminada sin conexión no queda en pausa: desaparece', async () => {
  const sala = await abrirSala('AAAAAA');
  const visita = await nuevaSesion();
  let salas: AnuncioSala[] = [];
  const dejar = crearDirectorioFirebase(async () => visita).observar((s) => (salas = s));
  const publicacion = crearDirectorioFirebase(async () => sala.sesion).publicar(anuncio);
  await hasta(() => salas.length === 1, 'publicado');
  publicacion.abandonar();
  sala.anfitrionaje.marcarCierre();
  await dormir(300);
  goOffline(sala.sesion.db);
  await hasta(() => salas.length === 0, 'desaparece');
  dejar();
});

it('crear otra sala quita del lobby la que se dejó sin cerrar', async () => {
  const sala = await abrirSala('AAAAAA');
  const publicacion = crearDirectorioFirebase(async () => sala.sesion).publicar(anuncio);
  await hasta(async () => (await admin('lobby/AAAAAA')) !== null, 'publicado');
  // La página se fue sin despedirse, y pasado el límite entre salas la misma cuenta abre otra.
  publicacion.abandonar();
  await admin(`limites/${sala.sesion.uid}/sala/t`, 'PUT', Date.now() - 60_000);
  const nueva = await transporte(sala.sesion).abrir('BBBBBB');
  await hasta(async () => (await admin('lobby/AAAAAA')) === null, 'se retira la anterior');
  nueva.cerrar();
  sala.anfitrionaje.cerrar();
});

it('sin servidor, el lobby lo dice a los 5 s', async () => {
  const visita = await nuevaSesion();
  goOffline(visita.db);
  const vistos: EstadoServicio[] = [];
  const dejar = crearDirectorioFirebase(async () => visita).observar((_s, e) => vistos.push(e));
  await hasta(() => vistos.includes('caido'), 'avisa', 8_000);
  dejar();
  goOnline(visita.db);
});

it('mide la sobrecarga de la base por cada mensaje entregado', async () => {
  const sala = await abrirSala('AAAAAA');
  const { invitado, anfitrion } = await invitar(sala, 'AAAAAA');
  const veces = 40;
  const medir = async (enviar: (i: number) => Promise<void>) => {
    await dormir(500);
    const antes = descargado();
    for (let i = 0; i < veces; i++) await enviar(i);
    await dormir(500);
    return (descargado() - antes) / veces;
  };
  const texto = 'x'.repeat(700);
  const entrega = await medir(async () => {
    const n = invitado.recibido.length;
    anfitrion.enlace.enviar(texto);
    await hasta(() => invitado.recibido.length > n, 'llega');
  });
  const ping = JSON.stringify({ tipo: 'ping', t: 123456.789 });
  const ciclo = await medir(async () => {
    const n = anfitrion.recibido.length;
    const m = invitado.recibido.length;
    invitado.enlace.enviar(ping);
    await hasta(() => anfitrion.recibido.length > n, 'ping');
    anfitrion.enlace.enviar(JSON.stringify({ tipo: 'pong', t: 123456.789, ahora: 123456.789 }));
    await hasta(() => invitado.recibido.length > m, 'pong');
  });
  console.log(`CONSUMO sobrecarga por entrega: ${Math.round(entrega - texto.length)} B; ciclo de ping: ${Math.round(ciclo)} B`);
  expect(entrega).toBeGreaterThan(texto.length);
  sala.anfitrionaje.cerrar();
});

it('el lobby reintenta si al principio no hay sesión', async () => {
  const visita = await nuevaSesion();
  let intentos = 0;
  const vistos: EstadoServicio[] = [];
  const dejar = crearDirectorioFirebase(async () => {
    if (++intentos === 1) throw new Error('sin sesión');
    return visita;
  }).observar((_s, e) => vistos.push(e));
  await hasta(() => vistos.at(-1) === 'activo', 'se recupera', 20_000);
  expect(vistos).toContain('caido');
  dejar();
});

it('el anuncio se repone al levantarse la sala, aunque alguien lo haya borrado', async () => {
  const sala = await abrirSala('AAAAAA');
  const publicacion = crearDirectorioFirebase(async () => sala.sesion).publicar(anuncio);
  await hasta(async () => (await admin('lobby/AAAAAA')) !== null, 'publicado');
  // El servidor nota tarde un corte viejo, con la sala ya reconectada.
  await admin('', 'PATCH', { 'salas/AAAAAA/caida': Date.now(), 'lobby/AAAAAA': null });
  await hasta(async () => (await admin('salas/AAAAAA/caida')) === null, 'la sala se recupera');
  await hasta(async () => (await admin('lobby/AAAAAA')) !== null, 'vuelve el anuncio', 10_000);
  publicacion.retirar();
  sala.anfitrionaje.cerrar();
});
