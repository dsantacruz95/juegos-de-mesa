// Lo que BICHOS le dice a la persona: el registro en palabras, las reglas, las formas de cada color y el silencio.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Carta } from '../src/juegos/bichos/arte/Carta';
import { Definiciones } from '../src/juegos/bichos/arte/Definiciones';
import { Organo } from '../src/juegos/bichos/arte/Organo';
import { FORMAS } from '../src/juegos/bichos/arte/otros';
import { cartaDe, TOTAL_CARTAS, type CartaId, type Color, type Suceso } from '../src/juegos/bichos/motor';
import type { VistaBichos } from '../src/juegos/bichos/red/mensajes';
import { Ayuda } from '../src/juegos/bichos/ui/Ayuda';
import { contarSuceso } from '../src/juegos/bichos/ui/textos';
import { nombreDe } from './bichos-apoyo';

/** Número de la primera carta con ese nombre corto. */
const carta = (nombre: string) => Array.from({ length: TOTAL_CARTAS }, (_, i) => i).find((i) => nombreDe(i) === nombre) as CartaId;

describe('registro en palabras (CB31)', () => {
  const estado = {
    jugadores: [
      { id: 'a', apodo: 'Ana', conectado: true },
      { id: 'b', apodo: 'Beto', conectado: true },
    ],
    sucesos: [],
  } as unknown as VistaBichos;
  const [corazon, cerebro] = [carta('Or'), carta('Oa')];
  const de = { id: 1, jugadorId: 'a' };
  const sobreBeto = { ...de, duenoId: 'b', organo: corazon };

  // [suceso, lo que lee un tercero, lo que lee Beto]
  const CASOS: [Suceso, string, string?][] = [
    [{ ...de, tipo: 'empieza' }, 'Empieza Ana'],
    [{ ...de, tipo: 'organo', organo: cerebro }, 'Ana puso un cerebro'],
    [{ ...sobreBeto, tipo: 'bicho', efecto: 'infecta' }, 'Ana infectó el corazón de Beto', 'Ana infectó tu corazón'],
    [{ ...sobreBeto, tipo: 'bicho', efecto: 'quita' }, 'Ana quitó la vacuna al corazón de Beto', 'Ana quitó la vacuna a tu corazón'],
    [{ ...sobreBeto, tipo: 'bicho', efecto: 'destruye' }, 'Ana destruyó el corazón de Beto', 'Ana destruyó tu corazón'],
    [{ ...de, tipo: 'medicina', organo: corazon, efecto: 'vacuna' }, 'Ana vacunó su corazón'],
    [{ ...de, tipo: 'medicina', organo: corazon, efecto: 'cura' }, 'Ana curó su corazón'],
    [{ ...de, tipo: 'medicina', organo: corazon, efecto: 'inmuniza' }, 'Ana inmunizó su corazón'],
    [{ ...sobreBeto, tipo: 'ladron' }, 'Ana jugó Mano larga: se llevó el corazón de Beto', 'Ana jugó Mano larga: se llevó tu corazón'],
    [
      { ...de, tipo: 'trasplante', duenos: ['a', 'b'], organos: [cerebro, corazon] },
      'Ana jugó Intercambio: el cerebro de Ana por el corazón de Beto',
      'Ana jugó Intercambio: el cerebro de Ana por tu corazón',
    ],
    [{ ...de, tipo: 'error', duenoId: 'b' }, 'Ana jugó Cambiazo: cambió su cuerpo con el de Beto'],
    [
      { ...de, tipo: 'contagio', movidos: [{ duenoId: 'b', bicho: carta('Br'), organo: corazon }] },
      'Ana estornudó: 1 bicho a Beto',
    ],
    [{ ...de, tipo: 'guante' }, 'Ana gritó ¡Suelten todo! Los demás cambian sus cartas y pierden el turno'],
    [{ ...de, tipo: 'descarte', cuantas: 1 }, 'Ana descartó 1 carta'],
    [{ ...de, tipo: 'descarte', cuantas: 3 }, 'Ana descartó 3 cartas'],
    [{ ...de, tipo: 'tiempo' }, 'Se le acabó el tiempo a Ana: descartó una al azar'],
    [{ id: 1, tipo: 'volteo' }, 'Se dio vuelta el descarte'],
    [{ ...de, tipo: 'sin_cartas' }, 'Ana no tiene cartas y pasa'],
    [{ id: 1, tipo: 'salio', jugadorId: 'z', apodo: 'Caro' }, 'Caro salió: sus cartas van al descarte'],
    [{ id: 1, tipo: 'gana', ganadores: ['a'] }, '¡Ana gana!'],
    [{ id: 1, tipo: 'partida_detenida' }, 'La partida se detuvo: faltan jugadores'],
  ];

  it.each(CASOS)('%o', (suceso, tercero, beto = tercero) => {
    expect(contarSuceso(suceso, estado, null)).toBe(tercero);
    expect(contarSuceso(suceso, estado, 'b')).toBe(beto);
  });
});

describe('ayuda', () => {
  const texto = renderToStaticMarkup(createElement(Ayuda)).replace(/<[^>]+>/g, '');

  it('avisa de que quien dirige la sala podría ver todo y que es para gente de confianza (CB25)', () => {
    expect(texto).toContain('podría llegar a ver todas las cartas');
    expect(texto).toContain('gente de confianza');
  });

  it('explica las reglas y nombra los cinco tratamientos (CB33)', () => {
    for (const parte of ['4 órganos sanos de distinto color', 'Estornudo', 'Mano larga', 'Intercambio', '¡Suelten todo!', 'Cambiazo']) {
      expect(texto).toContain(parte);
    }
  });
});

describe('cada color se reconoce sin verlo (CB32)', () => {
  const colores = Object.keys(FORMAS) as Color[];
  const definiciones = renderToStaticMarkup(createElement(Definiciones));
  /** El dibujo sin sus colores: solo queda la forma. */
  const silueta = (id: string) => {
    const dibujo = definiciones.split(`<symbol id="${id}"`)[1]!.split('</symbol>')[0]!;
    return [...dibujo.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]).join();
  };

  /** El Riñón robot no tiene bicho ni medicina. */
  const conBicho = colores.filter((c) => c !== 'gris');

  it('las seis formas son distintas', () => {
    expect(new Set(colores.map((c) => FORMAS[c])).size).toBe(6);
    for (const color of colores) expect(silueta(`bx-simbolo-${color}`)).toBe(FORMAS[color]);
  });

  it.each(['bicho', 'medicina', 'organo'])('los dibujos de %s difieren aun sin color', (tipo) => {
    const suyos = tipo === 'organo' ? colores : conBicho;
    const formas = suyos.map((c) => silueta(`bx-${tipo}-${c}`));
    expect(formas.every(Boolean)).toBe(true);
    expect(new Set(formas).size).toBe(suyos.length);
  });

  it('las cartas de color llevan su símbolo', () => {
    for (let id = 0; id < TOTAL_CARTAS; id++) {
      const datos = cartaDe(id);
      if (datos.tipo === 'tratamiento') continue;
      expect(renderToStaticMarkup(createElement(Carta, { carta: id as CartaId }))).toContain(`#bx-simbolo-${datos.color}"`);
    }
  });

  it.each([false, true])('los órganos puestos también (mini: %s)', (mini) => {
    for (const [color, letra] of [['rojo', 'r'], ['verde', 'v'], ['azul', 'a'], ['amarillo', 'y'], ['multi', 'm'], ['gris', 'g']] as const) {
      const html = renderToStaticMarkup(createElement(Organo, { pila: [carta(`O${letra}`)], mini }));
      expect(html).toContain(`d="${FORMAS[color]}"`);
    }
  });

  it('en pequeño, lo de encima de otro color también lleva su forma', () => {
    const html = renderToStaticMarkup(createElement(Organo, { pila: [carta('Or'), carta('Bm')], mini: true }));
    expect(html).toContain(`d="${FORMAS.multi}"`);
  });
});

describe('silencio (CB35)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('calla todos los sonidos y se recuerda al volver a cargar', async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
    });
    let voces = 0;
    const nada = () => {};
    const parametro = { setValueAtTime: nada, exponentialRampToValueAtTime: nada };
    const nodo = () => ({ connect: nada, start: nada, stop: nada, gain: parametro, frequency: parametro });
    vi.stubGlobal(
      'AudioContext',
      class {
        state = 'running';
        currentTime = 0;
        sampleRate = 100;
        destination = {};
        createDynamicsCompressor = nodo;
        createGain = nodo;
        createBuffer = () => ({ getChannelData: () => new Float32Array(50) });
        createOscillator = () => (voces++, nodo());
        createBufferSource = () => (voces++, nodo());
      },
    );
    const cargar = async () => {
      vi.resetModules();
      const sonido = await import('../src/juegos/bichos/ui/sonido');
      sonido.activar();
      return sonido;
    };
    const todo = (s: Awaited<ReturnType<typeof cargar>>) => {
      s.jugada({ id: 1, tipo: 'guante', jugadorId: 'a' });
      s.miTurno();
      s.teAfecta();
      s.apuro();
      s.victoria();
    };

    const primera = await cargar();
    todo(primera);
    expect(voces).toBeGreaterThan(0);

    primera.silenciar(true);
    voces = 0;
    todo(primera);
    expect(voces).toBe(0);

    const otra = await cargar();
    expect(otra.estaEnSilencio()).toBe(true);
    todo(otra);
    expect(voces).toBe(0);
  });
});
