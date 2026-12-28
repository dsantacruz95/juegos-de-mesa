// Emotes por el núcleo de salas, con BICHOS y red en memoria.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tomarAnfitrion, Anfitrion, type OpcionesAnfitrion } from '../src/juegos/bichos/red/anfitrion';
import { bichos } from '../src/juegos/bichos/red/juego';
import { EMOTES, VERSION } from '../src/juegos/bichos/red/mensajes';
import type { OpcionesCliente } from '../src/juegos/bichos/red/cliente';
import { CARAS, FRASES } from '../src/juegos/bichos/ui/listaDeEmotes';
import { abrirSala } from '../src/sala/nucleo/anfitrion';
import { ENTRE_EMOTES_MS } from '../src/sala/nucleo/mensajes';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';
import { abrir, invitar, motorDe, type Invitado } from './bichos-apoyo';

let red: RedMemoria;
let abiertos: { cerrar?: () => void; salir?: () => void }[];

beforeEach(() => {
  vi.useFakeTimers();
  red = new RedMemoria({ retraso: () => 20 });
  abiertos = [];
});

afterEach(() => {
  for (const x of abiertos) (x.salir ?? x.cerrar)!.call(x);
  vi.useRealTimers();
});

const pasar = (ms = 300) => vi.advanceTimersByTimeAsync(ms);

/** Los emotes que le llegan, como `[de, n]`. */
function escuchar(x: { alEmote(f: (de: string, n: number) => void): () => void }) {
  const oidos: [string, number][] = [];
  x.alEmote((de, n) => oidos.push([de, n]));
  return oidos;
}

async function sala(extra: Partial<OpcionesAnfitrion> = {}) {
  const anfitrion = await abrir(red, extra);
  abiertos.push(anfitrion);
  return anfitrion;
}

async function entrar(a: Anfitrion, apodo: string, extra: Partial<OpcionesCliente> = {}) {
  const cliente = invitar(red, a.codigo, apodo, extra);
  abiertos.push(cliente);
  await pasar();
  return cliente;
}

const idDe = (c: Invitado) => c.vista().jugadorId!;

/** Un enlace que habla a mano, sin el freno del cliente. */
async function crudo(a: Anfitrion, hola: object) {
  const promesa = red.transporte().unirse(a.codigo, new AbortController().signal);
  await pasar();
  const enlace = await promesa;
  const extremo = { enlace, cerrado: false };
  enlace.alCerrar(() => (extremo.cerrado = true));
  enlace.enviar(JSON.stringify({ tipo: 'hola', v: VERSION, ...hola }));
  await pasar();
  return { extremo, emote: (n: number) => enlace.enviar(JSON.stringify({ tipo: 'emote', n })) };
}

describe('emotes', () => {
  it('la lista del juego es la del catálogo', () => {
    expect(CARAS.length + FRASES.length).toBe(EMOTES);
  });

  it('llega a todos, tablero y mirones incluidos, y quien envía lo ve una sola vez y al instante', async () => {
    const tablero = await sala();
    const ana = await entrar(tablero, 'Ana');
    const beto = await entrar(tablero, 'Beto');
    const mira = await entrar(tablero, '', { mirar: true });
    const [enAna, enBeto, enMira, enTablero] = [ana, beto, mira, tablero].map(escuchar);
    const { version } = motorDe(tablero);

    expect(ana.emotear(11)).toBe(true);
    expect(enAna).toEqual([[idDe(ana), 11]]);
    await pasar();
    for (const oidos of [enAna, enBeto, enMira, enTablero]) expect(oidos).toEqual([[idDe(ana), 11]]);
    // No toca la partida ni la copia, ni hace que llegue un cambio.
    expect(motorDe(tablero).version).toBe(version);

    // Ni quien mira ni el tablero sin asiento envían.
    expect(mira.emotear(0)).toBe(false);
    expect(tablero.emotear(0)).toBe(false);
    await pasar();
    expect(enBeto).toHaveLength(1);
  });

  it('quien dirige y juega también envía', async () => {
    const anfitrion = await sala({ apodo: 'Dire' });
    const ana = await entrar(anfitrion, 'Ana');
    const [aqui, alla] = [escuchar(anfitrion), escuchar(ana)];
    expect(anfitrion.emotear(3)).toBe(true);
    await pasar();
    expect(aqui).toEqual([[anfitrion.anfitrionId, 3]]);
    expect(alla).toEqual([[anfitrion.anfitrionId, 3]]);
  });

  it('ráfaga de tres y luego uno cada 2,5 s', async () => {
    const tablero = await sala();
    const ana = await entrar(tablero, 'Ana');
    const oidos = escuchar(tablero);
    expect([1, 2, 3, 4].map((n) => ana.emotear(n))).toEqual([true, true, true, false]);
    await pasar(ENTRE_EMOTES_MS - 100);
    expect(ana.emotear(4)).toBe(false);
    await pasar(200);
    expect(ana.emotear(5)).toBe(true);
    await pasar();
    expect(oidos.map(([, n]) => n)).toEqual([1, 2, 3, 5]);
  });

  it('el exceso se ignora en el anfitrión: ni cierra ni cuenta como inválido', async () => {
    const tablero = await sala();
    const oidos = escuchar(tablero);
    const malo = await crudo(tablero, { apodo: 'Malo' });
    for (let i = 0; i < 20; i++) malo.emote(1);
    await pasar();
    expect(oidos).toHaveLength(3);
    expect(malo.extremo.cerrado).toBe(false);
    await pasar(ENTRE_EMOTES_MS);
    malo.emote(2);
    await pasar();
    expect(oidos).toHaveLength(4);
  });

  it('el anfitrión rellena algo antes: no se come el que la red adelantó', async () => {
    const tablero = await sala();
    const oidos = escuchar(tablero);
    const junto = await crudo(tablero, { apodo: 'Junto' });
    for (let i = 0; i < 3; i++) junto.emote(1);
    await pasar(2_100);
    junto.emote(2);
    await pasar();
    expect(oidos.map(([, n]) => n)).toEqual([1, 1, 1, 2]);
  });

  it.each([
    ['fuera de la lista', EMOTES, { apodo: 'Malo' }],
    ['fuera del esquema', 64, { apodo: 'Malo' }],
    ['negativo', -1, { apodo: 'Malo' }],
    ['con decimales', 1.5, { apodo: 'Malo' }],
    ['de quien solo mira', 1, { apodo: '', mirar: true }],
  ])('un número %s es inválido: al tercero se cierra y nadie lo recibe', async (_, n, hola) => {
    const tablero = await sala();
    const oidos = escuchar(tablero);
    const malo = await crudo(tablero, hola);
    for (let i = 0; i < 3; i++) malo.emote(n);
    await pasar();
    expect(malo.extremo.cerrado).toBe(true);
    expect(oidos).toEqual([]);
  });

  it('en un juego sin emotes el mensaje es inválido y nadie puede enviar', async () => {
    const { emotes: _sin, ...juego } = bichos(null);
    const anfitrion = await abrirSala(Anfitrion, juego, {
      transport: red.transporte(),
      apodo: 'Dire',
      titulo: 'Sin emotes',
      ubicacion: 'PE',
      enLobby: true,
      ahora: Date.now,
      fecha: Date.now,
      azar: semilla(5),
    });
    abiertos.push(anfitrion);
    const oidos = escuchar(anfitrion);
    expect(anfitrion.emotear(0)).toBe(false);
    const malo = await crudo(anfitrion, { apodo: 'Malo' });
    for (let i = 0; i < 3; i++) malo.emote(0);
    await pasar();
    expect(malo.extremo.cerrado).toBe(true);
    expect(oidos).toEqual([]);
  });

  it('sin señal quien dirige no envía, y al volver sí', async () => {
    const anfitrion = await sala({ apodo: 'Dire' });
    red.cambiarSenal(anfitrion.codigo, false);
    expect(anfitrion.emotear(1)).toBe(false);
    red.cambiarSenal(anfitrion.codigo, true);
    await pasar();
    expect(anfitrion.emotear(1)).toBe(true);
  });

  it('tras un relevo siguen llegando, desde quien ahora dirige y hacia los demás', async () => {
    const anfitrion = await sala({ apodo: 'Dire', fecha: Date.now });
    const equipo = red.transporte('ana');
    let relevo: Anfitrion | undefined;
    const ana = invitar(
      red,
      anfitrion.codigo,
      'Ana',
      { dirigir: async () => (relevo = await tomarAnfitrion(anfitrion.codigo, { transport: equipo, ahora: Date.now, fecha: Date.now })) },
      equipo,
    );
    abiertos.push(ana);
    await pasar();
    const beto = await entrar(anfitrion, 'Beto');
    anfitrion.iniciar();
    await pasar();
    red.ausentar(anfitrion.codigo, true);
    await pasar(20_000);
    abiertos.push(relevo!);
    expect(beto.vista().situacion).toBe('dentro');
    const [enAna, enBeto] = [escuchar(relevo!), escuchar(beto)];
    expect(relevo!.emotear(7)).toBe(true);
    await pasar();
    expect(beto.emotear(8)).toBe(true);
    await pasar();
    const esperado = [
      [relevo!.anfitrionId, 7],
      [idDe(beto), 8],
    ];
    expect(enAna).toEqual(esperado);
    expect(enBeto).toEqual(esperado);
  });
});
