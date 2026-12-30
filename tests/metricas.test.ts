// Qué se cuenta de una sala, y que contar no la moleste nunca.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearAnfitrion as crearBichos } from '../src/juegos/bichos/red/anfitrion';
import { crearAnfitrion as crearBingo } from '../src/juegos/bingo/red/anfitrion';
import { objetivoDe } from '../src/juegos/bingo/motor';
import { crearAnfitrion as crearLudo } from '../src/juegos/ludo/red/anfitrion';
import { crearAnfitrion as crearOcho } from '../src/juegos/ocho-locos/red/anfitrion';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { contar, ENTRE_ENVIOS_MS, MAX_FALLOS, RENOVAR_MS, type Metricas, type SalaContable } from '../src/metricas/contar';
import type { Ficha, SalaEnVivo } from '../src/metricas/forma';
import { crearAnfitrion as crearZas } from '../src/sala/anfitrion';
import { RedMemoria } from '../src/sala/transporte/memoria';

type Vista = Parameters<Parameters<SalaContable['observar']>[0]>[0];

/** Una base que anota lo que le piden. */
function base(antes: string | null = null) {
  const hechos: [string, ...unknown[]][] = [];
  const red = {
    enVivo: vi.fn(async (codigo: string, sala: SalaEnVivo) => void hechos.push(['enVivo', codigo, sala])),
    retirar: vi.fn(async (codigo: string) => void hechos.push(['retirar', codigo])),
    fichaDe: vi.fn(async () => antes),
    abrir: vi.fn(async (id: string, ficha: Ficha) => void hechos.push(['abrir', id, ficha])),
    cerrar: vi.fn(async (id: string) => void hechos.push(['cerrar', id])),
  } satisfies Metricas;
  return { red, hechos };
}

function salaDe(partida: Vista['estado']['partida'] = null, gente = 3) {
  let vista: Vista = {
    estado: { jugadores: Array.from({ length: gente }, () => ({ conectado: true })), partida },
    senalActiva: true,
    claveBloqueadaHasta: null,
    terminada: null,
    faltan: [],
  };
  const oyentes = new Set<(v: Vista) => void>();
  const sala: SalaContable = {
    codigo: 'ABCDEF',
    vista: () => vista,
    navegadores: () => gente + 1,
    observar: (f) => {
      oyentes.add(f);
      f(vista);
      return () => oyentes.delete(f);
    },
  };
  const poner = (estado: Partial<Vista['estado']>, terminada: Vista['terminada'] = null) => {
    vista = { ...vista, estado: { ...vista.estado, ...estado }, terminada };
    for (const f of oyentes) f(vista);
    return vi.advanceTimersByTimeAsync(0);
  };
  return { sala, poner, fase: (fase: string) => poner({ partida: { fase } }), oyentes };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('partidas', () => {
  it('abre una ficha al empezar y la cierra solo si la partida llega a su final', async () => {
    const { red, hechos } = base();
    const { sala, fase } = salaDe();
    contar('zas', sala, red);
    await fase('turno');
    const id = red.abrir.mock.calls[0]![0];
    expect(id).toMatch(/^[0-9a-f]{16}$/);
    expect(red.abrir.mock.calls[0]![1]).toEqual({ j: 'zas', n: 3 });
    await fase('finRonda');
    await fase('turno');
    expect(red.cerrar).not.toHaveBeenCalled();
    await fase('finPartida');
    expect(red.cerrar.mock.calls).toEqual([[id]]);
    // La revancha es otra.
    await fase('turno');
    expect(red.abrir).toHaveBeenCalledTimes(2);
    expect(red.abrir.mock.calls[1]![0]).not.toBe(id);
    expect(hechos.filter(([que]) => que === 'cerrar')).toHaveLength(1);
  });

  it('una partida cortada porque se fue la gente queda sin terminar, y la siguiente se cuenta aparte', async () => {
    const { red } = base();
    const { sala, fase, poner } = salaDe();
    contar('zas', sala, red);
    await fase('turno');
    await poner({ partida: null });
    expect(red.cerrar).not.toHaveBeenCalled();
    await fase('turno');
    await fase('finPartida');
    expect(red.cerrar.mock.calls).toEqual([[red.abrir.mock.calls[1]![0]]]);
  });

  it('cerrar la sala a media partida no la da por terminada', async () => {
    const { red } = base();
    const { sala, fase, poner } = salaDe();
    contar('zas', sala, red);
    await fase('turno');
    await poner({}, 'cerrada');
    expect(red.cerrar).not.toHaveBeenCalled();
    expect(red.retirar.mock.calls).toEqual([['ABCDEF']]);
  });

  it('quien toma el mando sigue la misma ficha; si no la encuentra, no inventa otra', async () => {
    for (const antes of ['0123456789abcdef', null]) {
      const { red } = base(antes);
      const { sala, fase } = salaDe({ fase: 'turno' });
      contar('zas', sala, red);
      await vi.advanceTimersByTimeAsync(0);
      // La sala en vivo espera a saber cuál es, para no borrarla.
      expect(red.enVivo.mock.calls[0]![1].p).toBe(antes ?? undefined);
      await fase('finPartida');
      expect(red.abrir).not.toHaveBeenCalled();
      expect(red.cerrar.mock.calls).toEqual(antes ? [[antes]] : []);
    }
  });

  it('una ficha que tarda en abrirse se cierra igual, y después', async () => {
    const { red } = base();
    let listo!: () => void;
    red.abrir.mockImplementationOnce(() => new Promise((f) => (listo = () => f(undefined))));
    const { sala, fase } = salaDe();
    contar('zas', sala, red);
    await fase('turno');
    await fase('finPartida');
    expect(red.cerrar).not.toHaveBeenCalled();
    listo();
    await vi.advanceTimersByTimeAsync(0);
    expect(red.cerrar.mock.calls).toEqual([[red.abrir.mock.calls[0]![0]]]);
  });
});

describe('sala en vivo', () => {
  it('se escribe al crearla, con calma cuando cambia, y se renueva cada minuto', async () => {
    const { red } = base();
    const { sala, poner, fase } = salaDe(null, 1);
    contar('ludo', sala, red);
    expect(red.enVivo.mock.calls).toEqual([['ABCDEF', { j: 'ludo', n: 1, c: 2, e: 'esperando' }]]);
    await poner({ jugadores: [{ conectado: true }, { conectado: true }, { conectado: false }] });
    expect(red.enVivo).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(ENTRE_ENVIOS_MS);
    expect(red.enVivo.mock.calls[1]![1]).toEqual({ j: 'ludo', n: 2, c: 2, e: 'esperando' });
    await vi.advanceTimersByTimeAsync(ENTRE_ENVIOS_MS);
    await fase('turno');
    expect(red.enVivo.mock.calls[2]![1]).toMatchObject({ e: 'jugando', p: red.abrir.mock.calls[0]![0] });
    await vi.advanceTimersByTimeAsync(RENOVAR_MS - 5_000);
    expect(red.enVivo).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(red.enVivo).toHaveBeenCalledTimes(4);
  });

  it('relevada no se borra: es de quien dirige ahora', async () => {
    const { red } = base();
    const { sala, poner } = salaDe();
    contar('zas', sala, red);
    await poner({}, 'relevada');
    await vi.advanceTimersByTimeAsync(RENOVAR_MS * 3);
    expect(red.retirar).not.toHaveBeenCalled();
    expect(red.enVivo).toHaveBeenCalledTimes(1);
  });

  it('sin conexión queda una sola escritura esperando', async () => {
    const { red } = base();
    red.enVivo.mockImplementation(() => new Promise(() => {}));
    const { sala, fase } = salaDe();
    contar('zas', sala, red);
    await vi.advanceTimersByTimeAsync(RENOVAR_MS * 10);
    await fase('turno');
    expect(red.enVivo).toHaveBeenCalledTimes(1);
  });
});

describe('si no se puede contar', () => {
  it('se rinde a los tres rechazos seguidos y no vuelve a insistir', async () => {
    const { red } = base();
    for (const f of Object.values(red)) f.mockRejectedValue(new Error('PERMISSION_DENIED') as never);
    const { sala, fase } = salaDe();
    contar('zas', sala, red);
    await vi.advanceTimersByTimeAsync(RENOVAR_MS * 5);
    await fase('turno');
    await fase('finPartida');
    await fase('turno');
    const pedidos = red.enVivo.mock.calls.length + red.abrir.mock.calls.length;
    expect(pedidos).toBe(MAX_FALLOS);
    expect(red.cerrar).not.toHaveBeenCalled();
  });

  it('un rechazo suelto no lo detiene', async () => {
    const { red } = base();
    red.enVivo.mockRejectedValueOnce(new Error('PERMISSION_DENIED'));
    const { sala, fase } = salaDe();
    contar('zas', sala, red);
    await vi.advanceTimersByTimeAsync(ENTRE_ENVIOS_MS);
    expect(red.enVivo).toHaveBeenCalledTimes(2);
    await fase('turno');
    expect(red.abrir).toHaveBeenCalledTimes(1);
  });

  it('un estado que no entiende no llega a la sala', async () => {
    const { red } = base();
    const { sala, poner } = salaDe();
    contar('zas', sala, red);
    await expect(poner({ jugadores: null as never, partida: { fase: 'turno' } })).resolves.toBeDefined();
    await poner({}, 'cerrada');
    expect(red.abrir).not.toHaveBeenCalled();
  });
});

describe('los juegos de verdad', () => {
  const comunes = () => ({
    transport: new RedMemoria({ retraso: () => 0 }).transporte('ana'),
    apodo: 'Ana',
    titulo: 'Sala secreta',
    ubicacion: 'PE' as const,
    clave: 'clave-secreta',
    enLobby: true,
    pulso: () => () => {},
  });
  const crear = {
    zas: () => crearZas({ ...comunes(), categorias: CATEGORIAS }),
    bingo: () => crearBingo({ ...comunes(), objetivo: objetivoDe('full') }),
    bichos: () => crearBichos({ ...comunes(), segundos: 60, mazoCon: { expansion: true, viti: true } }),
    ludo: () => crearLudo({ ...comunes(), opciones: { modo: 'parejas', largo: 'rapido', segundos: 15 } }),
    ocholocos: () => crearOcho({ ...comunes(), opciones: { parejas: true, acumular: true, hastaQueSalga: false, segundos: 30 } }),
  };

  it.each([
    ['zas', undefined],
    ['bingo', undefined],
    ['bichos', 'xv'],
    ['ludo', 'rp'],
    ['ocholocos', 'p'],
  ] as const)('%s: su ficha dice cuántos y con qué opciones, sin nombres', async (juego, opciones) => {
    const { red, hechos } = base();
    const creado = crear[juego]();
    await vi.advanceTimersByTimeAsync(50);
    const anfitrion = await creado;
    const gente = ['b', 'c', 'd'].map((id) => ({ tipo: 'unir' as const, jugadorId: id, apodo: `Apodo ${id}` }));
    for (const accion of gente) (anfitrion as unknown as { actuar(a: object): unknown }).actuar(accion);
    contar(juego, anfitrion as unknown as SalaContable, red);
    expect(anfitrion.iniciar()).toBeNull();
    await vi.advanceTimersByTimeAsync(0);
    expect(red.abrir.mock.calls.map(([, ficha]) => ficha)).toEqual([{ j: juego, n: 4, ...(opciones && { o: opciones }) }]);
    anfitrion.cerrar();
    expect(JSON.stringify(hechos)).not.toMatch(/Apodo|Ana|secreta/);
  });

  it('uno nuevo se cuenta sin opciones', async () => {
    const { red } = base();
    const { sala, poner } = salaDe();
    contar('trivia', sala, red);
    await poner({ partida: { fase: 'pregunta', modo: 'parejas' }, opciones: { parejas: true } });
    expect(red.abrir.mock.calls[0]![1]).toEqual({ j: 'trivia', n: 3 });
  });
});
