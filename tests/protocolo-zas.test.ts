// Graba todo lo que cruza una partida guionizada de ¡Zas!: el protocolo v2 no debe cambiar ni un byte.
// Para regenerar la grabación, solo si el cambio de protocolo es a propósito:
//   GRABAR_PROTOCOLO=1 npx vitest run tests/protocolo-zas.test.ts
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { LETRAS } from '../src/juegos/zas/motor';
import { crearAnfitrion, type Anfitrion } from '../src/sala/anfitrion';
import { Cliente } from '../src/sala/cliente';
import { aValor } from '../src/sala/directorio/esquema';
import { anuncioDe } from '../src/sala/publicacion';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import { semilla } from './apoyo';

const GRABACION = 'tests/fijos/protocolo-zas-v2.txt';
const CLAVE = 'clave-de-prueba';
/** Propias de la prueba: cambiar las del juego no debe cambiar la grabación. */
const CATEGORIAS = ['Animales', 'Frutas', 'Países', 'Oficios', 'Colores', 'Comidas', 'Deportes', 'Ciudades'];

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
  const azar = semilla(19);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((destino) => {
    const bytes = destino as Uint8Array;
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(azar() * 256);
    return destino;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const pasar = (ms = 500) => vi.advanceTimersByTimeAsync(ms);

async function grabar(): Promise<string> {
  const lineas: string[] = [];
  const red = new RedMemoria({ retraso: () => 20 });

  /** Lo que envía el invitado. */
  const invitado = (nombre: string) => {
    const base = red.transporte(nombre);
    const transport: Transport = {
      abrir: base.abrir,
      unirse: async (codigo, corte) => {
        const enlace = await base.unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          cerrar: () => enlace.cerrar(),
          alCerrar: (f) => enlace.alCerrar(f),
          alRecibir: (f) => enlace.alRecibir(f),
          enviar: (texto) => {
            lineas.push(`${nombre} > ${texto}`);
            enlace.enviar(texto);
          },
        };
      },
    };
    return Object.assign(transport, { caer: base.caer, volver: base.volver });
  };

  /** Lo que envía el anfitrión, a quién. */
  const casa = red.transporte('anfitrion');
  const anfitrion: Anfitrion = await crearAnfitrion({
    transport: {
      unirse: casa.unirse,
      abrir: async (codigo) => {
        const real = await casa.abrir(codigo);
        return {
          ...real,
          alConectar: (f) =>
            real.alConectar((enlace) => {
              const enviar = enlace.enviar.bind(enlace);
              enlace.enviar = (texto) => {
                lineas.push(`${enlace.identidad} < ${texto}`);
                enviar(texto);
              };
              f(enlace);
            }),
        };
      },
    },
    categorias: CATEGORIAS,
    apodo: 'Ana',
    titulo: 'Los viernes',
    ubicacion: 'PE',
    clave: CLAVE,
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(11),
  });

  const anuncio = () => lineas.push(`anuncio ${JSON.stringify(aValor(anuncioDe(anfitrion.estado())!))}`);
  anuncio();
  expect(lineas.at(-1)).toBe('anuncio {"t":"Los viernes","u":"PE","n":1,"e":"esperando","k":true}');

  // Entradas a mano: mirar (que ¡Zas! no admite), sin clave, clave mala y versión distinta.
  const crudo = async (nombre: string) => {
    const enlace = await Promise.all([
      invitado(nombre).unirse(anfitrion.codigo, new AbortController().signal),
      pasar(100),
    ]).then(([e]) => e);
    return async (mensaje: object) => {
      enlace.enviar(JSON.stringify(mensaje));
      await pasar(200);
    };
  };
  const hola = { tipo: 'hola', v: 2, apodo: 'Curioso', secreto: 'c'.repeat(32) };
  const curioso = await crudo('curioso');
  await curioso({ ...hola, mirar: true });
  await curioso(hola);
  await curioso({ ...hola, clave: 'mala' });
  const futuro = await crudo('futuro');
  await futuro({ tipo: 'hola', v: 3 });

  const entrar = (nombre: string, apodo: string, clave: string) => {
    const equipo = invitado(nombre);
    const cliente = new Cliente({ transport: equipo, codigo: anfitrion.codigo, apodo, clave, ahora: Date.now });
    return Object.assign(cliente, { equipo });
  };
  const beto = entrar('beto', 'Beto', 'mala');
  await pasar();
  beto.reintentarEntrada({ clave: CLAVE });
  await pasar();
  const caro = entrar('caro', 'Ana', CLAVE);
  await pasar();
  caro.reintentarEntrada({ apodo: 'Caro' });
  await pasar(12_000);
  anuncio();

  const clientes = [beto, caro];
  const partida = () => anfitrion.estado().partida!;
  let palabras = 0;
  /** Juega quien tiene el turno. */
  const jugar = () => {
    const turno = partida().turno!;
    const palabra = `${LETRAS.find((l) => partida().letras[l] === null)}palabra${palabras++}`;
    const cliente = clientes.find((c) => c.vista().jugadorId === turno.jugadorId);
    if (cliente) cliente.jugar(turno.id, palabra);
    else anfitrion.jugar(turno.id, palabra);
  };

  expect(anfitrion.iniciar()).toBeNull();
  await pasar(3_500);
  anuncio();
  // Fuera de turno, para ver el `negado`.
  const ajeno = clientes.find((c) => c.vista().jugadorId !== partida().turno!.jugadorId)!;
  ajeno.jugar(partida().turno!.id, 'Ajena');
  await pasar();
  jugar();
  await pasar();
  jugar();
  await pasar();

  // Impugnación y votos, con un voto repetido.
  const jugada = partida().jugadas.at(-1)!;
  const votantes = clientes.filter((c) => c.vista().jugadorId !== jugada.autorId);
  votantes[0]!.impugnar(jugada.id);
  await pasar();
  const votacion = partida().votacion!;
  votantes[0]!.votar(votacion.id, false);
  votantes[0]!.votar(votacion.id, false);
  await pasar();
  for (const otro of votantes.slice(1)) otro.votar(votacion.id, false);
  if (jugada.autorId !== anfitrion.anfitrionId) anfitrion.votar(votacion.id, false);
  await pasar();
  jugar();
  await pasar();

  // Reconexión.
  caro.equipo.caer();
  await pasar(26_000);
  caro.equipo.volver();
  await pasar(10_000);
  expect(caro.vista().situacion).toBe('dentro');

  // Entrada cerrada y expulsión.
  anfitrion.cerrarEntrada(true);
  const dani = entrar('dani', 'Dani', CLAVE);
  await pasar();
  expect(dani.vista().rechazo?.motivo).toBe('entrada_cerrada');
  dani.salir();
  anfitrion.expulsar(caro.vista().jugadorId!);
  await pasar();
  anfitrion.cerrarEntrada(false);
  await pasar();
  anuncio();

  // Hasta el final: solo responde el anfitrión, y así gana las rondas que faltan.
  let ultimoTurno = 0;
  for (let i = 0; i < 1_000 && anfitrion.estado().partida?.fase !== 'finPartida'; i++) {
    const turno = partida().turno;
    if (turno && turno.id !== ultimoTurno && turno.jugadorId === anfitrion.anfitrionId) {
      ultimoTurno = turno.id;
      jugar();
    }
    await pasar(500);
  }
  expect(partida().fase).toBe('finPartida');
  anuncio();

  // Alguien entra y sale, y después se va el anfitrión.
  const eva = entrar('eva', 'Eva', CLAVE);
  await pasar(1_000);
  eva.salir();
  await pasar();
  anfitrion.cerrar();
  await pasar();
  for (const cliente of clientes) cliente.salir();

  return `${lineas.join('\n')}\n`;
}

it('el protocolo de ¡Zas! es el de la grabación', async () => {
  const grabado = await grabar();
  if (process.env.GRABAR_PROTOCOLO) writeFileSync(GRABACION, grabado);
  expect(existsSync(GRABACION), 'falta la grabación').toBe(true);
  expect(grabado.split('\n')).toEqual(readFileSync(GRABACION, 'utf8').split('\n'));
});
