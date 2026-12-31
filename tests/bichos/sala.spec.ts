// BICHOS con salas de verdad contra los emuladores: `npm run test:bichos`.
// Las reglas del juego se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan.
import type { Page } from '@playwright/test';
import { generate } from 'lean-qr';

import { cartasDe, type OpcionesDeMazo } from '../../src/juegos/bichos/motor/cartas';
import {
  boton,
  codigoQr,
  crearSala,
  cuerpos,
  deQuienEsElTurno,
  empezarPartida,
  entrar,
  expect,
  jugadores,
  jugarHastaElFinal,
  jugarTurno,
  mano,
  mirar,
  miTurno,
  sentarse,
  test,
  titulo,
} from './apoyo';

const TARDE = 'Juegas desde la próxima partida.';

test('tablero y tres celulares: partida completa y otra más', async ({ persona }) => {
  test.setTimeout(400_000);
  const nombre = `Sobremesa ${Math.random().toString(36).slice(2, 7)}`;
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero, { nombre });
  await jugadores(tablero, 0);
  await expect(tablero.getByText('Tiempo por turno: Sin límite')).toBeVisible();

  const [ana, beto, caro] = [await persona(), await persona(), await persona()];
  await entrar(ana, codigo, 'Ana');
  // A Beto la sala le sale en la lista.
  await beto.goto('bichos/');
  await beto.getByRole('button', { name: new RegExp(`^${nombre}`) }).click();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await entrar(caro, codigo, 'Caro');
  await jugadores(tablero, 3);
  await boton(tablero, 'Empezar partida').click();

  const celulares = [ana, beto, caro];
  for (const p of celulares) await expect(p.locator('[data-carta]')).toHaveCount(3);
  // Sin límite no hay reloj (CB22).
  await expect(tablero.getByText('sin límite', { exact: true })).toBeVisible();
  await expect(tablero.getByRole('timer')).toHaveCount(0);

  await jugarHastaElFinal(tablero, celulares);
  for (const p of celulares) await expect(titulo(p, /^¡(Gana|Ganaste)/)).toBeVisible();
  // La capa del ganador sale también en el tablero, que no tiene quién la cierre: se va sola.
  const capa = tablero.getByRole('dialog', { name: /^Gana/ });
  await expect(capa).toBeVisible();
  await expect(capa).toHaveCount(0);

  await boton(tablero, 'Jugar otra partida').click();
  for (const p of celulares) await expect(p.locator('[data-carta]')).toHaveCount(3);
  // En los cuerpos: el registro también puede decir «3 cartas».
  await expect(cuerpos(tablero).getByText('3 cartas', { exact: true })).toHaveCount(3);
});

test('recarga a mitad, llegar tarde, mirar y sentarse', async ({ persona }) => {
  const { tablero, codigo, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  for (let i = 0; i < 3; i++) await jugarTurno(await deQuienEsElTurno(celulares));

  const beto = celulares[1]!;
  const antes = await mano(beto);
  await beto.reload();
  await expect(beto.locator('[data-carta]')).toHaveCount(antes.length);
  expect(await mano(beto)).toEqual(antes);

  const dani = await persona();
  await entrar(dani, codigo, 'Dani');
  await expect(dani.getByText(TARDE)).toBeVisible();
  await expect(dani.locator('[data-carta]')).toHaveCount(0);

  const eva = await persona();
  await mirar(eva, codigo);
  await expect(boton(eva, 'Sentarme')).toBeVisible();
  await expect(eva.locator('[data-carta]')).toHaveCount(0);
  await eva.reload();
  await expect(boton(eva, 'Sentarme')).toBeVisible();

  // Con un apodo usado puede volver a mirar y probar con otro.
  await sentarse(eva, 'Ana');
  await expect(titulo(eva, 'Elige otro apodo')).toBeVisible();
  await boton(eva, 'Solo mirar').click();
  await sentarse(eva, 'Eva');
  await expect(eva.getByText(TARDE)).toBeVisible();
  await expect(cuerpos(tablero)).toBeVisible();
});

test('sala llena, solo mirar y expulsión', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  const celulares: Page[] = [];
  for (const apodo of ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede']) {
    const p = await persona();
    await entrar(p, codigo, apodo);
    celulares.push(p);
  }
  await jugadores(tablero, 6);

  const gil = await persona();
  await entrar(gil, codigo, 'Gil');
  await expect(gil.getByText('La sala está llena (6 de 6).')).toBeVisible();
  await boton(gil, 'Solo mirar').click();
  await jugadores(gil, 6);
  await expect(boton(gil, 'Sentarme')).toHaveCount(0);

  const caro = celulares[2]!;
  await boton(tablero, 'Expulsar a Caro').click();
  await boton(tablero, 'Sí').click();
  await expect(caro.getByText('Quien creó la sala te sacó de ella.')).toBeVisible();
  await jugadores(tablero, 5);
  // Con un lugar libre, quien miraba ya puede sentarse; la persona expulsada no vuelve.
  await sentarse(gil, 'Gil');
  await jugadores(tablero, 6);
  await caro.reload();
  await caro.getByLabel('Tu apodo').fill('Caro');
  await boton(caro, 'Entrar').click();
  await expect(titulo(caro, 'No estás en la sala')).toBeVisible();
});

test('sala con clave: entrar, mirar y recargar', async ({ persona }) => {
  const [ivo, juli, kai] = [await persona(), await persona(), await persona()];
  const codigo = await crearSala(ivo, { apodo: 'Ivo', clave: 'secreta' });

  await entrar(juli, codigo, 'Juli');
  await juli.getByLabel('Clave de la sala').fill('otra cosa');
  await boton(juli, 'Entrar').click();
  await expect(juli.getByText('Esa clave no es.')).toBeVisible();
  await juli.getByLabel('Clave de la sala').fill('secreta');
  await boton(juli, 'Entrar').click();
  await jugadores(juli, 2);

  await mirar(kai, codigo);
  const darClave = async () => {
    await kai.getByLabel('Clave de la sala').fill('secreta');
    await boton(kai, 'Entrar').click();
    await expect(boton(kai, 'Sentarme')).toBeVisible();
  };
  await darClave();
  // La clave nunca se guarda: al recargar se pide otra vez.
  await kai.reload();
  await darClave();
});

test('miran como mucho cuatro', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  for (let i = 0; i < 4; i++) {
    const p = await persona();
    await mirar(p, codigo);
    await expect(boton(p, 'Sentarme')).toBeVisible();
  }
  const quinto = await persona();
  await mirar(quinto, codigo);
  await expect(quinto.getByText('Ya no hay lugar para mirar esta sala.')).toBeVisible();
});

test('un turno de 30 s que se agota cambia una carta y pasa (CB21)', async ({ persona }) => {
  const { tablero, celulares } = await empezarPartida(persona, ['Ana', 'Beto'], { tiempo: '30 segundos' });
  const actual = await deQuienEsElTurno(celulares);
  const [apodo, otro] = actual === celulares[0] ? ['Ana', celulares[1]!] : ['Beto', celulares[0]!];
  const antes = await mano(actual);
  // Deja una carta a medio elegir.
  const elegida = actual.locator(`[data-carta="${antes[0]}"]`);
  await elegida.click();
  await expect(elegida).toHaveAttribute('aria-pressed', 'true');
  await expect(actual.getByRole('timer')).toBeVisible();

  await expect(miTurno(otro)).toBeVisible({ timeout: 60_000 });
  const despues = await mano(actual);
  expect(despues).toHaveLength(3);
  expect(despues.filter((c) => antes.includes(c))).toHaveLength(2);
  await expect(actual.locator('[data-carta][aria-pressed="true"]')).toHaveCount(0);
  await expect(tablero.getByRole('listitem').filter({ hasText: `Se le acabó el tiempo a ${apodo}` })).toBeVisible();
  await expect(tablero.getByText('Descarte 1', { exact: true })).toBeVisible();
});

test('el QR lleva el enlace exacto de la sala', async ({ persona, baseURL }) => {
  const [tablero, celular] = [await persona('grande'), await persona()];
  const codigo = await crearSala(tablero);
  const enlace = `${baseURL}bichos/#sala=${codigo}`;

  // Sin lector de QR en el Chrome de las pruebas, se compara módulo a módulo con la matriz de ese enlace.
  const comprobar = async (p: Page) => {
    const dibujo = await codigoQr(p).evaluate((svg) => ({
      vista: svg.getAttribute('viewBox'),
      trazo: svg.querySelector('path')!.getAttribute('d')!,
      tinta: svg.querySelector('path')!.getAttribute('fill'),
      papel: svg.querySelector('rect')!.getAttribute('fill'),
    }));
    const qr = generate(enlace);
    const margen = 4;
    const esperados: string[] = [];
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) esperados.push(`M${x + margen} ${y + margen}h1v1h-1z`);
    }
    expect(dibujo.vista).toBe(`0 0 ${qr.size + 2 * margen} ${qr.size + 2 * margen}`);
    expect(dibujo.trazo).toBe(esperados.join(''));
    expect([dibujo.tinta, dibujo.papel]).toEqual(['#000', '#fff']);
    const caja = (await codigoQr(p).boundingBox())!;
    expect(caja.width).toBeGreaterThanOrEqual(200);
    expect(caja.height).toBeCloseTo(caja.width, 0);
  };
  await comprobar(tablero);

  await celular.goto(enlace);
  await celular.getByLabel('Tu apodo').fill('Ana');
  await boton(celular, 'Entrar').click();
  await jugadores(celular, 1);
  await expect(codigoQr(celular)).toHaveCount(0);
  await boton(celular, 'Mostrar QR').click();
  await comprobar(celular);
});

test('un código del otro juego lleva a su página, una sola vez', async ({ persona }) => {
  const [deBichos, deZas] = [await persona('grande'), await persona('grande')];
  const bichos = await crearSala(deBichos);
  await deZas.goto('zas/#salas');
  await boton(deZas, 'Crear sala').click();
  await deZas.getByLabel('Título de la sala').fill('Sala de palabras');
  await deZas.getByLabel('Tu apodo').fill('Zoe');
  await boton(deZas, 'Crear sala').click();
  await expect(titulo(deZas, 'Sala de palabras')).toBeVisible();
  const zas = (await deZas.locator('strong').first().innerText()).trim();

  // Código de BICHOS escrito en la otra página: salta y no vuelve a pedir el apodo.
  const lalo = await persona();
  await lalo.goto('zas/#salas');
  await boton(lalo, 'Entrar con código').click();
  await lalo.getByLabel('Código de la sala').fill(bichos);
  await lalo.getByLabel('Tu apodo').fill('Lalo');
  await boton(lalo, 'Entrar').click();
  await expect(lalo).toHaveURL(/\/bichos\/#sala=/);
  await jugadores(lalo, 1);

  const mia = await persona();
  await entrar(mia, zas, 'Mia');
  await expect(mia).toHaveURL(/\/zas\/#sala=/);
  await expect(mia.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();

  // El camino más largo: de la primera página a la última, pasando por todas y sin repetir el apodo.
  const deTrivia = await persona('grande');
  await deTrivia.goto('trivia/#salas');
  await boton(deTrivia, 'Crear sala').click();
  await boton(deTrivia, 'Crear sala').click();
  await expect(deTrivia.getByRole('region', { name: 'Invitar' })).toBeVisible();
  const trivia = (await deTrivia.locator('strong').first().innerText()).trim();
  const noe = await persona();
  await noe.goto('zas/#salas');
  await boton(noe, 'Entrar con código').click();
  await noe.getByLabel('Código de la sala').fill(trivia);
  await noe.getByLabel('Tu apodo').fill('Noe');
  const antes = Date.now();
  await boton(noe, 'Entrar').click();
  await expect(noe).toHaveURL(/\/trivia\/#sala=/);
  await expect(noe.getByRole('heading', { name: 'Jugadores (2/20)' })).toBeVisible();
  test.info().annotations.push({ type: 'cinco saltos', description: `${Date.now() - antes} ms` });

  // Quien ya pasó por las demás páginas no rebota: se le avisa.
  for (const [ruta, codigo] of [
    [`bichos/#sala=${zas}&de=zas,bingo,ocholocos,ludo,trivia`, zas],
    [`zas/#sala=${bichos}&de=bichos,bingo,ocholocos,ludo,trivia`, bichos],
  ] as const) {
    const p = await persona();
    await p.goto(ruta);
    await p.getByLabel('Tu apodo').fill('Nico');
    await boton(p, 'Entrar').click();
    await expect(p.getByText('Hay una versión nueva del juego.')).toBeVisible();
    expect(p.url()).toContain(codigo);
    expect(p.url()).toContain(ruta.split('#')[0]!);
  }
});

test('lo que recibe un celular no trae la mano de otro', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  const [ana, beto] = [await persona(), await persona()];

  // Todo mensaje del juego que llega a Ana, sacado de las tramas de Firebase.
  const recibidos: object[] = [];
  const buscar = (valor: unknown) => {
    if (typeof valor === 'string' && valor.startsWith('{')) {
      try {
        buscar(JSON.parse(valor));
      } catch {
        // Trama partida: los mensajes de una partida recién repartida caben en una.
      }
    } else if (valor && typeof valor === 'object') {
      if ('tipo' in valor) recibidos.push(valor);
      else Object.values(valor).forEach(buscar);
    }
  };
  ana.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => buscar(String(payload))));

  await entrar(ana, codigo, 'Ana');
  await entrar(beto, codigo, 'Beto');
  await jugadores(tablero, 2);
  await boton(tablero, 'Empezar partida').click();
  for (const p of [ana, beto]) await expect(p.locator('[data-carta]')).toHaveCount(3);

  // Recién repartido no hay nada a la vista: la única lista de cartas que puede llegar es la mano propia.
  const listas: number[][] = [];
  const juntar = (valor: unknown) => {
    if (Array.isArray(valor) && valor.length && valor.every((x) => typeof x === 'number')) listas.push(valor);
    else if (valor && typeof valor === 'object') Object.values(valor).forEach(juntar);
  };
  recibidos.forEach(juntar);
  const mia = await mano(ana);
  expect(listas.length, 'se leyó la mano que le llegó a Ana').toBeGreaterThan(0);
  for (const lista of listas) expect([...lista].sort((a, b) => a - b)).toEqual(mia);
});

test('el tiempo se elige entre cuatro y todos lo ven antes de empezar (CB2)', async ({ persona }) => {
  const [formulario, tablero, ana] = [await persona(), await persona('grande'), await persona()];
  await formulario.goto('bichos/');
  await boton(formulario, 'Crear sala').click();
  const opciones = formulario.getByRole('group', { name: 'Tiempo por turno' }).getByRole('radio');
  await expect(opciones).toHaveCount(4);
  for (const nombre of ['30 segundos', '60 segundos', '90 segundos', 'Sin límite']) {
    await expect(formulario.getByRole('radio', { name: nombre })).toBeVisible();
  }
  await expect(formulario.getByRole('radio', { name: '60 segundos' })).toBeChecked();

  const codigo = await crearSala(tablero, { tiempo: '90 segundos' });
  await entrar(ana, codigo, 'Ana');
  for (const p of [tablero, ana]) await expect(p.getByText('Tiempo por turno: 90 segundos')).toBeVisible();
});

test('cada lobby dice el juego y el cupo de cada sala, y al tocarla abre el suyo (CB36)', async ({ persona }) => {
  const marca = Math.random().toString(36).slice(2, 7);
  const [deBichos, deZas, lalo] = [await persona('grande'), await persona('grande'), await persona()];
  const bichos = await crearSala(deBichos, { nombre: `Bichos ${marca}` });
  await deZas.goto('zas/#salas');
  await boton(deZas, 'Crear sala').click();
  await deZas.getByLabel('Título de la sala').fill(`Palabras ${marca}`);
  await deZas.getByLabel('Tu apodo').fill('Zoe');
  await boton(deZas, 'Crear sala').click();
  await expect(titulo(deZas, `Palabras ${marca}`)).toBeVisible();
  const zas = (await deZas.locator('strong').first().innerText()).trim();

  const fila = (nombre: string) => lalo.getByRole('button', { name: new RegExp(`^${nombre} ${marca}`) });
  await lalo.goto('zas/#salas');
  await expect(fila('Bichos')).toContainText('BICHOS');
  await expect(fila('Bichos')).toContainText('0/6');
  await expect(fila('Palabras')).toContainText('1/8');
  await fila('Bichos').click();
  await expect(lalo).toHaveURL(new RegExp(`/bichos/#sala=${bichos}`));
  await expect(lalo.getByLabel('Tu apodo')).toBeVisible();

  await lalo.goto('bichos/#salas');
  await expect(fila('Palabras')).toContainText('¡Zas!');
  await expect(fila('Palabras')).toContainText('1/8');
  await fila('Palabras').click();
  await expect(lalo).toHaveURL(new RegExp(`/zas/#sala=${zas}`));
  await expect(lalo.getByLabel('Tu apodo')).toBeVisible();
});

test('si el tablero se cae, un celular sigue dirigiendo sin perder las cartas, y el tablero vuelve a mirar (CR10)', async ({ persona }) => {
  const { tablero, codigo, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  const manos = [await mano(celulares[0]!), await mano(celulares[1]!)];
  const cdp = await tablero.context().newCDPSession(tablero);
  void cdp.send('Page.crash').catch(() => {});

  const [ana, beto] = celulares;
  await expect(ana!.getByText('El tablero salió. Ahora tu pantalla dirige la partida: déjala a la vista.')).toBeVisible({ timeout: 30_000 });
  await expect(beto!.getByText('Ahora dirige Ana.')).toBeVisible({ timeout: 30_000 });
  for (const [i, p] of celulares.entries()) expect(await mano(p)).toEqual(manos[i]);
  await jugarTurno(await deQuienEsElTurno(celulares));

  const vuelta = await tablero.context().newPage();
  // El equipo recuerda que ya miraba: se ofrece volver.
  await vuelta.goto(`bichos/#sala=${codigo}`);
  await boton(vuelta, 'Volver a mirar').click();
  await expect(cuerpos(vuelta)).toBeVisible();
  await expect(vuelta.locator('[data-carta]')).toHaveCount(0);
});

test('recargar el tablero a media partida no la termina: la retoma y sigue siendo tablero', async ({ persona }) => {
  const { tablero, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  const antes = await mano(celulares[0]!);
  await tablero.reload();
  await expect(boton(tablero, 'Sala')).toBeVisible();
  await expect(cuerpos(tablero)).toBeVisible();
  await expect(tablero.locator('[data-carta]')).toHaveCount(0);
  expect(await mano(celulares[0]!)).toEqual(antes);
  await jugarTurno(await deQuienEsElTurno(celulares));
});

// --- Viti, emotes y expansión con varias personas en la sala ---

// Las cartas por su número, que es fijo (motor/cartas.ts).
const CORAZON = 0, CORAZON_2 = 1, CORAZON_3 = 2, ESTOMAGO = 5, ESTOMAGO_2 = 6, CEREBRO = 10, CEREBRO_2 = 11, HUESO = 15;
const BICHO_ROJO = 21, BICHO_VERDE = 25, BICHO_AZUL = 29, BICHO_MULTI = 37, MED_AZUL = 46;
const LADRON = 60, GUANTE = 66, VITI = 68, BURBUJA = 90, CAFECITO = 96, FRASCO = 98;

/**
 * Fija el reparto sin tocar el juego: quien dirige baraja con `crypto.getRandomValues` de dos en 32 bits
 * (src/azar.ts), así que aquí se le dan los números que dejan el mazo en este orden. Empieza quien entró primero.
 */
function barajaDe(mazoCon: OpcionesDeMazo, manos: number[][], robos: number[]) {
  const pedidas = [...manos.flat(), ...robos];
  const mazo = cartasDe(mazoCon);
  expect(pedidas.filter((c) => !mazo.includes(c)), 'cartas que no están en ese mazo').toEqual([]);
  expect(new Set(pedidas).size, 'cartas repetidas').toBe(pedidas.length);
  // Se roba del final: la primera pedida va al final.
  const orden = [...mazo.filter((c) => !pedidas.includes(c)), ...[...pedidas].reverse()];
  const pares: [number, number][] = [];
  for (let i = mazo.length - 1; i > 0; i--) {
    const j = mazo.indexOf(orden[i]!);
    [mazo[i], mazo[j]] = [mazo[j]!, mazo[i]!];
    const n = Math.floor(((j + 0.5) / (i + 1)) * 2 ** 53);
    pares.push([Math.floor(n / 2 ** 32) * 2 ** 11, n % 2 ** 32]);
  }
  pares.push([0, 0]);
  return pares;
}

type Cola = { __azar?: [number, number][] };

/** Antes de abrir la página de quien dirige. */
const prepararAzar = (p: Page) =>
  p.addInitScript(() => {
    const real = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = <T extends ArrayBufferView | null>(a: T): T => {
      const par = a instanceof Uint32Array && a.length === 2 ? (window as unknown as Cola).__azar?.shift() : undefined;
      if (!par) return real(a as Uint8Array<ArrayBuffer>) as unknown as T;
      (a as unknown as Uint32Array).set(par);
      return a;
    };
  });

const cargarAzar = (p: Page, pares: [number, number][]) =>
  p.evaluate((pares) => void ((window as unknown as Cola).__azar = pares), pares);

interface Visto {
  ventanas: number;
  botones: number;
  burbujas: { de: string; n: string; texto: string }[];
}

/** Anota lo que pasa por la pantalla, aunque dure poco: en una máquina lenta, mirar después llega tarde. */
const anotar = (p: Page) =>
  p.addInitScript(() => {
    const visto = { ventanas: 0, botones: 0, burbujas: [] as { de: string; n: string; texto: string }[] };
    (window as unknown as { __visto: typeof visto }).__visto = visto;
    const ya = new WeakSet<Element>();
    const nuevos = (selector: string, hacer: (el: HTMLElement) => void) =>
      document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
        if (ya.has(el)) return;
        ya.add(el);
        hacer(el);
      });
    new MutationObserver(() => {
      nuevos('[data-ventana]', () => visto.ventanas++);
      nuevos('[data-frenar]', () => visto.botones++);
      nuevos('[data-burbuja]', (el) =>
        visto.burbujas.push({ de: el.dataset.burbuja!, n: el.dataset.emoteN!, texto: el.textContent ?? '' }),
      );
    }).observe(document, { childList: true, subtree: true });
  });

const visto = (p: Page) => p.evaluate(() => (window as unknown as { __visto: Visto }).__visto);

type Persona = Parameters<Parameters<typeof test>[2]>[0]['persona'];

/** Tablero con el reparto fijado y celulares que anotan lo que ven. */
async function mesaFija(
  persona: Persona,
  apodos: string[],
  { expansion = false, sinViti = false, manos, robos }: { expansion?: boolean; sinViti?: boolean; manos: number[][]; robos: number[] },
) {
  const tablero = await persona('grande');
  await prepararAzar(tablero);
  await anotar(tablero);
  const codigo = await crearSala(tablero, { expansion, sinViti });
  const celulares: Page[] = [];
  for (const apodo of apodos) {
    const p = await persona();
    await anotar(p);
    await entrar(p, codigo, apodo);
    await jugadores(p, celulares.push(p));
  }
  await jugadores(tablero, apodos.length);
  await cargarAzar(tablero, barajaDe({ expansion, viti: !sinViti }, manos, robos));
  await boton(tablero, 'Empezar partida').click();
  for (const [i, p] of celulares.entries()) await tiene(p, manos[i]!);
  return { tablero, codigo, celulares };
}

const tiene = (p: Page, cartas: number[]) =>
  expect.poll(() => mano(p), { timeout: 30_000 }).toEqual([...cartas].sort((a, b) => a - b));

const carta = (p: Page, id: number) => p.locator(`[data-carta="${id}"]`);
const opcion = (p: Page, nombre: string) => p.locator('section[aria-labelledby="objetivos"]').getByRole('button', { name: nombre });

/** El estado de un órgano, como lo lee esa pantalla. */
const organo = (p: Page, id: number, estado: string) =>
  expect(p.locator(`[data-ancla="organo:${id}"] [data-organo]`)).toHaveAccessibleName(new RegExp(`, ${estado}$`), {
    timeout: 30_000,
  });

async function jugar(p: Page, id: number, objetivo?: string) {
  await expect(miTurno(p)).toBeVisible({ timeout: 30_000 });
  // Justo después de una jugada los toques se ignoran medio segundo.
  await expect(async () => {
    if (!(await carta(p, id).count())) return;
    await carta(p, id).click({ timeout: 2_000 });
    if (objetivo) await opcion(p, objetivo).click({ timeout: 2_000 });
    await p.locator('[data-confirmar]').click({ timeout: 2_000 });
    await expect(carta(p, id)).toHaveCount(0, { timeout: 3_000 });
  }).toPass({ timeout: 45_000 });
}

test('crear sala: versión y Viti se eligen, se explican y la espera los muestra a todos', async ({ persona }) => {
  const formulario = await persona();
  await formulario.goto('bichos/');
  await boton(formulario, 'Crear sala').click();
  const version = formulario.getByRole('group', { name: 'Versión' });
  await expect(version.getByRole('radio', { name: 'Básica' })).toBeChecked();
  await expect(version.getByRole('radio', { name: 'Expansión' })).not.toBeChecked();
  await expect(formulario.getByRole('checkbox', { name: 'Incluir a Viti' })).toBeChecked();
  await expect(formulario.getByText(/Hay una sola en todo el mazo.*se va un bicho de tu cuerpo y nadie puede atacar/)).toBeVisible();

  const casos = [
    [{}, 'Versión: Básica.', 'Se juega con Viti (una sola carta).'],
    [{ sinViti: true }, 'Versión: Básica.', 'Se juega sin Viti.'],
    [{ expansion: true }, 'Versión: Expansión. Cada ataque espera 5 segundos.', 'Se juega con Viti (una sola carta).'],
  ] as const;
  for (const [opciones, textoVersion, textoViti] of casos) {
    const [tablero, ana] = [await persona('grande'), await persona()];
    const codigo = await crearSala(tablero, opciones);
    await entrar(ana, codigo, 'Ana');
    await jugadores(ana, 1);
    for (const p of [tablero, ana]) {
      await expect(p.getByText(textoVersion, { exact: true })).toBeVisible();
      await expect(p.getByText(textoViti, { exact: true })).toBeVisible();
    }
  }
});

test('lobby: la expansión sale marcada, convive con la básica y se entra desde la lista', async ({ persona }) => {
  const marca = Math.random().toString(36).slice(2, 7);
  const [uno, otro, lalo] = [await persona('grande'), await persona('grande'), await persona()];
  const grande = await crearSala(uno, { nombre: `Grande ${marca}`, expansion: true });
  await crearSala(otro, { nombre: `Chica ${marca}` });

  await lalo.goto('bichos/#salas');
  const fila = (nombre: string) => lalo.getByRole('button', { name: new RegExp(`^${nombre} ${marca}`) });
  await expect(fila('Grande')).toContainText('BICHOS · Expansión');
  await expect(fila('Chica')).toContainText('BICHOS');
  await expect(fila('Chica')).not.toContainText('Expansión');
  await fila('Grande').click();
  await lalo.getByLabel('Tu apodo').fill('Lalo');
  await boton(lalo, 'Entrar').click();
  await expect(lalo).toHaveURL(new RegExp(`#sala=${grande}`));
  await jugadores(uno, 1);
  await jugadores(otro, 0);
  await expect(lalo.getByText('Versión: Expansión.', { exact: false })).toBeVisible();
});

test('jugar otra partida conserva la expansión sin Viti', async ({ persona }) => {
  test.setTimeout(300_000);
  const { tablero, celulares } = await mesaFija(persona, ['Ana', 'Beto'], {
    expansion: true,
    sinViti: true,
    manos: [[CORAZON, ESTOMAGO, CEREBRO], [CORAZON_2, ESTOMAGO_2, CEREBRO_2]],
    robos: [HUESO, 22, 23, 24, 26, 27],
  });
  const [ana, beto] = celulares as [Page, Page];
  for (const [suya, deBeto] of [[CORAZON, CORAZON_2], [ESTOMAGO, ESTOMAGO_2], [CEREBRO, CEREBRO_2]] as const) {
    await jugar(ana, suya);
    await jugar(beto, deBeto);
  }
  await jugar(ana, HUESO);
  await expect(titulo(ana, /^¡Ganaste/)).toBeVisible();

  // Con la básica estas cartas no existirían, y con Viti el mazo saldría en otro orden.
  const manos = [[69, 73, BURBUJA], [70, 71, 72]];
  await cargarAzar(tablero, barajaDe({ expansion: true, viti: false }, manos, []));
  await boton(tablero, 'Jugar otra partida').click();
  await tiene(ana, manos[0]!);
  await tiene(beto, manos[1]!);
});

test('emotes: se ven en las otras pantallas, sin expulsar a nadie, en espera, partida y final', async ({ persona }) => {
  test.setTimeout(300_000);
  const tablero = await persona('grande');
  await prepararAzar(tablero);
  await anotar(tablero);
  const codigo = await crearSala(tablero);
  const [ana, beto, eva] = [await persona(), await persona(), await persona()];
  for (const p of [ana, beto, eva]) await anotar(p);
  await entrar(ana, codigo, 'Ana');
  await jugadores(ana, 1);
  await entrar(beto, codigo, 'Beto');
  await mirar(eva, codigo);
  await jugadores(eva, 2);
  await jugadores(tablero, 2);
  const botonDe = (p: Page) => p.getByRole('button', { name: /^Emotes/ });
  const panel = (p: Page) => p.getByRole('dialog', { name: 'Emotes' });
  await expect(botonDe(ana)).toBeVisible();
  await expect(botonDe(eva)).toHaveCount(0);
  await expect(botonDe(tablero)).toHaveCount(0);

  const mandar = async (p: Page, nombre: string) => {
    await expect(botonDe(p)).toHaveAccessibleName('Emotes');
    await botonDe(p).click();
    await panel(p).getByRole('button', { name: nombre, exact: true }).click();
  };
  const cuantos = async (p: Page, n: number) => (await visto(p)).burbujas.filter((b) => b.n === String(n)).length;
  const llega = async (n: number, apodo: string, pantallas: Page[], veces = 1) => {
    for (const p of pantallas) {
      await expect.poll(() => cuantos(p, n)).toBe(veces);
      expect((await visto(p)).burbujas.filter((b) => b.n === String(n)).at(-1)!.texto).toContain(apodo);
    }
  };

  // En espera: llega a los demás y sale junto a quien lo mandó.
  await mandar(ana, 'Viti se ríe');
  await llega(0, 'Ana', [beto, tablero, eva, ana]);
  await mandar(beto, '¡Casi!');
  await llega(11, 'Beto', [ana, tablero, eva]);
  const ids = new Set((await visto(tablero)).burbujas.map((b) => b.de));
  expect(ids.size, 'cada quien con su identificador').toBe(2);

  // Ráfaga: se insiste sin esperar la recarga.
  for (let i = 0; i < 8; i++) {
    await botonDe(ana).click();
    await panel(ana).getByRole('button', { name: '¡Asu!', exact: true }).click({ force: true });
    if (await panel(ana).isVisible()) await ana.keyboard.press('Escape');
  }
  await expect.poll(() => cuantos(tablero, 13)).toBeGreaterThan(0);
  for (const p of [tablero, ana, beto]) await jugadores(p, 2);
  await mandar(ana, 'No seas malo');
  await llega(17, 'Ana', [beto, tablero, eva]);

  // Silenciado, Beto no ve los ajenos; los demás sí. Al reactivar, vuelve a verlos.
  await botonDe(beto).click();
  await panel(beto).getByRole('button', { name: 'Silenciar emotes' }).click();
  await beto.keyboard.press('Escape');
  await mandar(ana, '¿En serio?');
  await llega(18, 'Ana', [tablero, eva]);
  await botonDe(beto).click();
  await panel(beto).getByRole('button', { name: 'Emotes silenciados' }).click();
  await beto.keyboard.press('Escape');
  await mandar(ana, '¡Revancha!');
  await llega(21, 'Ana', [beto, tablero]);
  expect(await cuantos(beto, 18), 'lo silenciado no apareció').toBe(0);

  // En partida.
  await cargarAzar(
    tablero,
    barajaDe({ expansion: false, viti: true }, [[CORAZON, ESTOMAGO, CEREBRO], [CORAZON_2, ESTOMAGO_2, CEREBRO_2]], [HUESO, 22, 23, 24, 26, 27]),
  );
  await boton(tablero, 'Empezar partida').click();
  await tiene(ana, [CORAZON, ESTOMAGO, CEREBRO]);
  await mandar(beto, '¡Suerte pe!');
  await llega(20, 'Beto', [ana, tablero, eva]);

  // En el final.
  for (const [suya, deBeto] of [[CORAZON, CORAZON_2], [ESTOMAGO, ESTOMAGO_2], [CEREBRO, CEREBRO_2]] as const) {
    await jugar(ana, suya);
    await jugar(beto, deBeto);
  }
  await jugar(ana, HUESO);
  await expect(titulo(beto, /^¡Gana/)).toBeVisible();
  const cerrar = beto.getByRole('dialog', { name: /^Gana/ });
  await expect(cerrar).toHaveCount(0);
  await mandar(beto, '¡Bien jugado!');
  await llega(15, 'Beto', [ana, tablero, eva]);
});

test('expansión con tres: Burbuja y redirigir, ataque sin freno, Cafecito y frasco', async ({ persona }) => {
  test.setTimeout(300_000);
  const { tablero, celulares } = await mesaFija(persona, ['Ana', 'Beto', 'Caro'], {
    expansion: true,
    manos: [[CORAZON, BICHO_MULTI, ESTOMAGO], [CEREBRO, BURBUJA, HUESO], [CORAZON_2, BICHO_ROJO, CORAZON_3]],
    robos: [CAFECITO, 43, 47, FRASCO, 44, 48, 39, 49, 50, 51],
  });
  const [ana, beto, caro] = celulares as [Page, Page, Page];
  await jugar(ana, CORAZON);
  await jugar(beto, CEREBRO);
  await jugar(caro, CORAZON_2);

  // Ana ataca el cerebro de Beto, que lo frena.
  await jugar(ana, BICHO_MULTI, 'Cerebro, libre, de Beto');
  const burbuja = beto.locator('[data-frenar]');
  await expect(async () => {
    // El primer cuarto de segundo el botón ignora el toque.
    // Ya usada, el botón desaparece: preguntar por él esperaría a que volviera.
    if ((await burbuja.count()) && (await burbuja.isEnabled({ timeout: 500 }))) await burbuja.click({ timeout: 1_000 });
    await expect(ana.locator('[data-paso="redirige"]')).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 20_000, intervals: [200] });
  for (const p of [tablero, beto, caro]) await expect(p.locator('[data-paso="redirige"]')).toBeVisible();
  await expect(tablero.getByRole('listitem').filter({ hasText: 'Beto usó una Burbuja' }).first()).toBeVisible();
  for (const p of [tablero, ana, caro]) expect((await visto(p)).botones, 'solo quien la tiene ve el botón').toBe(0);
  await expect(opcion(ana, 'Cerebro, libre, de Beto')).toHaveCount(0);
  await expect(boton(ana, 'Cancelar')).toHaveCount(0);
  await expect(async () => {
    // Si ya se mandó y solo tarda en volver, no se busca otra vez lo que ya no está.
    if (await opcion(ana, 'Corazón, libre, de Caro').count()) {
      await opcion(ana, 'Corazón, libre, de Caro').click({ timeout: 2_000 });
      await ana.locator('[data-confirmar]').click({ timeout: 2_000 });
    }
    await expect(ana.locator('[data-paso]')).toHaveCount(0, { timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await organo(tablero, CORAZON_2, 'infectado');
  await organo(tablero, CEREBRO, 'libre');
  await tiene(ana, [ESTOMAGO, CAFECITO, FRASCO]);

  // Beto empezó su turno con una carta menos y repone hasta tres.
  await expect(miTurno(beto)).toBeVisible();
  await tiene(beto, [HUESO, 43]);
  await jugar(beto, HUESO);
  await tiene(beto, [43, 44, 48]);

  // Un ataque que nadie frena llega solo.
  await jugar(caro, BICHO_ROJO, 'Corazón, libre, de Ana');
  await organo(tablero, CORAZON, 'infectado');
  await tiene(caro, [CORAZON_3, 47, 39]);
  expect((await visto(tablero)).ventanas, 'hubo ventana en los dos ataques').toBeGreaterThanOrEqual(2);

  // Cafecito: dos cartas más.
  await jugar(ana, CAFECITO);
  for (const p of [tablero, ana, beto, caro]) await expect(p.locator('[data-paso="extra"]')).toBeVisible();
  await jugar(ana, FRASCO, 'Corazón, infectado, de tu cuerpo');
  await organo(tablero, CORAZON, 'libre');
  await jugar(ana, ESTOMAGO);
  await organo(tablero, ESTOMAGO, 'libre');
  await tiene(ana, [49, 50, 51]);
  await expect(miTurno(beto)).toBeVisible();
  await expect(tablero.locator('[data-paso]')).toHaveCount(0);
});

const INTERRUMPIDA = {
  expansion: true,
  manos: [[CORAZON, BICHO_VERDE, BICHO_AZUL], [ESTOMAGO, CEREBRO, BICHO_ROJO]],
  robos: [CAFECITO, 44, HUESO, 45, MED_AZUL, 47, 48, 49],
};

test('recargar en plena ventana y en medio de un Cafecito no traba ni pierde cartas', async ({ persona }) => {
  test.setTimeout(300_000);
  const { tablero, celulares } = await mesaFija(persona, ['Ana', 'Beto'], INTERRUMPIDA);
  const [ana, beto] = celulares as [Page, Page];
  const enElAire = (p: Page) => expect(p.locator('[data-ventana]')).toBeVisible();
  await jugar(ana, CORAZON);
  await jugar(beto, ESTOMAGO);

  // Recarga quien ataca.
  await jugar(ana, BICHO_VERDE, 'Estómago, libre, de Beto');
  await enElAire(ana);
  await ana.reload();
  await organo(tablero, ESTOMAGO, 'infectado');
  await tiene(ana, [BICHO_AZUL, CAFECITO, HUESO]);
  await tiene(beto, [CEREBRO, BICHO_ROJO, 44]);

  // Recarga a quien atacan.
  await jugar(beto, BICHO_ROJO, 'Corazón, libre, de Ana');
  await enElAire(ana);
  await ana.reload();
  await organo(tablero, CORAZON, 'infectado');
  await tiene(ana, [BICHO_AZUL, CAFECITO, HUESO]);
  await tiene(beto, [CEREBRO, 44, 45]);

  // En medio del Cafecito recargan quien juega y quien dirige.
  await jugar(ana, CAFECITO);
  await expect(ana.locator('[data-paso="extra"]')).toBeVisible();
  await ana.reload();
  await expect(ana.locator('[data-paso="extra"]')).toBeVisible();
  await tablero.reload();
  await expect(tablero.locator('[data-paso="extra"]')).toBeVisible();
  await jugar(ana, HUESO);
  await expect(ana.locator('[data-paso="extra"]')).toContainText('1 carta más');
  await expect(async () => {
    if (await boton(ana, 'Terminar').isVisible()) await boton(ana, 'Terminar').click({ timeout: 2_000 });
    await expect(miTurno(beto)).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await tiene(ana, [BICHO_AZUL, MED_AZUL, 47]);

  // Recarga quien dirige.
  await jugar(beto, CEREBRO);
  await jugar(ana, BICHO_AZUL, 'Cerebro, libre, de Beto');
  await enElAire(tablero);
  await tablero.reload();
  await organo(tablero, CEREBRO, 'infectado');
  await expect(miTurno(beto)).toBeVisible({ timeout: 30_000 });
  await tiene(ana, [MED_AZUL, 47, 49]);
  await tiene(beto, [44, 45, 48]);
});

test('relevo de quien dirige con una carta en el aire', async ({ persona }) => {
  test.setTimeout(300_000);
  const { tablero, celulares } = await mesaFija(persona, ['Ana', 'Beto'], INTERRUMPIDA);
  const [ana, beto] = celulares as [Page, Page];
  await jugar(ana, CORAZON);
  await jugar(beto, ESTOMAGO);
  await jugar(ana, BICHO_VERDE, 'Estómago, libre, de Beto');
  await expect(tablero.locator('[data-ventana]')).toBeVisible();
  const cdp = await tablero.context().newCDPSession(tablero);
  void cdp.send('Page.crash').catch(() => {});

  await expect(beto.getByText('Ahora dirige Ana.')).toBeVisible({ timeout: 45_000 });
  await organo(beto, ESTOMAGO, 'infectado');
  await expect(miTurno(beto)).toBeVisible({ timeout: 30_000 });
  await tiene(ana, [BICHO_AZUL, CAFECITO, HUESO]);
  await tiene(beto, [CEREBRO, BICHO_ROJO, 44]);
  // Y la partida sigue, con otro ataque dirigido ya por Ana.
  await jugar(beto, BICHO_ROJO, 'Corazón, libre, de Ana');
  await organo(ana, CORAZON, 'infectado');
  await expect(miTurno(ana)).toBeVisible({ timeout: 30_000 });
  await tiene(beto, [CEREBRO, 44, 45]);
});

test('Viti en sala: la tregua se ve en todas, bloquea a todos y termina a tiempo', async ({ persona }) => {
  test.setTimeout(300_000);
  const { tablero, celulares } = await mesaFija(persona, ['Ana', 'Beto', 'Caro'], {
    manos: [[VITI, CORAZON, MED_AZUL], [BICHO_ROJO, LADRON, ESTOMAGO], [CEREBRO, GUANTE, BICHO_VERDE]],
    robos: [HUESO, 47, 38, 48, 49, 50, 51, 52],
  });
  const [ana, beto, caro] = celulares as [Page, Page, Page];
  const todas = [tablero, ana, beto, caro];
  const aviso = (p: Page) => p.locator('b', { hasText: 'Shhh… Viti duerme.' });
  await jugar(ana, CORAZON);
  await jugar(beto, BICHO_ROJO, 'Corazón, libre, de Ana');
  await jugar(caro, CEREBRO);
  for (const p of todas) await expect(aviso(p)).toHaveCount(0);
  await jugar(ana, VITI, 'Corazón, infectado, de tu cuerpo');
  await organo(tablero, CORAZON, 'libre');
  for (const p of todas) await expect(aviso(p)).toBeVisible();

  const bloqueada = async (p: Page, id: number) => {
    await expect(miTurno(p)).toBeVisible();
    await expect(async () => {
      await carta(p, id).click({ timeout: 2_000 });
      await expect(p.getByText('Ahora no se puede: Shhh… Viti duerme.', { exact: false })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
    await expect(p.locator('[data-confirmar]')).toHaveCount(0);
    await boton(p, 'Cancelar').click();
  };
  await bloqueada(beto, LADRON);
  await jugar(beto, ESTOMAGO);
  for (const p of todas) await expect(aviso(p)).toBeVisible();
  await bloqueada(caro, GUANTE);
  // Beto ya tiene un estómago: sin la tregua, este bicho valdría.
  await bloqueada(caro, BICHO_VERDE);
  await expect(async () => {
    if (await carta(caro, GUANTE).count()) {
      if (await boton(caro, 'Cancelar').isVisible()) await boton(caro, 'Cancelar').click({ timeout: 2_000 });
      await carta(caro, GUANTE).click({ timeout: 2_000 });
      // «Descartar esta» la deja marcada: falta confirmar.
      await boton(caro, 'Descartar esta').click({ timeout: 2_000 });
      await caro.locator('[data-confirmar]').click({ timeout: 2_000 });
    }
    await expect(miTurno(ana)).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });

  // Empieza el turno de Ana: se acabó en todas.
  for (const p of todas) await expect(aviso(p)).toHaveCount(0);
  await jugar(ana, HUESO);
  await jugar(beto, LADRON, 'Cerebro, libre, de Caro');
  await expect(beto.locator(`[data-ancla="organo:${CEREBRO}"]`)).toBeVisible();
  await expect(tablero.getByRole('list', { name: 'Cuerpo de Beto' }).locator(`[data-ancla="organo:${CEREBRO}"]`)).toBeVisible();
  // En la básica no hay cartas en camino.
  for (const p of todas) expect((await visto(p)).ventanas).toBe(0);
});
