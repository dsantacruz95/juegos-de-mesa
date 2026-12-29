// Ocho locos con salas de verdad contra los emuladores: `npm run test:ocho-salas`.
// Las reglas se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan.
// Con `CAPTURAS=<carpeta>` se guardan las pantallas en celular y PC.
import type { Page } from '@playwright/test';

import { boton, expect, test, titulo } from '../bichos/apoyo';

const CAPTURAS = process.env.CAPTURAS;
async function capturar(p: Page, nombre: string) {
  if (!CAPTURAS) return;
  const antes = p.viewportSize()!;
  for (const [width, height] of [
    [390, 780],
    [1366, 768],
  ] as const) {
    await p.setViewportSize({ width, height });
    await p.screenshot({ path: `${CAPTURAS}/${nombre}-${width}.png`, fullPage: true });
  }
  await p.setViewportSize(antes);
}

type Persona = (grande?: 'grande') => Promise<Page>;

const jugadores = (p: Page, n: number) => expect(p.getByRole('heading', { name: `Jugadores (${n}/8)` })).toBeVisible();
const cartas = (p: Page) => p.locator('[data-carta]');
const mano = async (p: Page) => (await cartas(p).evaluateAll((c) => c.map((x) => Number(x.getAttribute('data-carta'))))).sort((a, b) => a - b);
const miTurno = (p: Page) => p.getByRole('heading', { name: '¡Tu turno!' });
const campeon = (p: Page) => titulo(p, /^¡(Gana|Ganan|Ganaste)/);
const pillado = (p: Page) => boton(p, /^¡Pillado!/);
const ultima = (p: Page) => boton(p, '¡Última!');

interface Sala {
  /** Sin apodo, la pantalla es el tablero. */
  apodo?: string;
  parejas?: boolean;
}

/** Sin límite de tiempo: el reloj no juega por nadie mientras la prueba mira. Devuelve el código. */
async function crear(p: Page, { apodo, parejas }: Sala = {}) {
  await p.goto('ocho-locos/');
  await boton(p, 'Crear sala').click();
  if (apodo) await p.getByLabel('Tu apodo').fill(apodo);
  else await p.getByRole('radio', { name: 'Esta pantalla es el tablero' }).check();
  if (parejas) await p.getByRole('radio', { name: 'En parejas' }).check();
  await p.getByRole('radio', { name: 'Sin límite' }).check();
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('region', { name: 'Invitar' })).toBeVisible();
  return (await p.locator('strong').first().innerText()).trim();
}

async function entrar(p: Page, codigo: string, apodo: string) {
  await p.goto(`ocho-locos/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
}

/** Quien crea la sala juega; los demás entran y se reparte. */
async function empezar(persona: Persona, apodos: string[], sala: Omit<Sala, 'apodo'> = {}) {
  const [primero, ...resto] = apodos as [string, ...string[]];
  const anfitrion = await persona();
  const codigo = await crear(anfitrion, { ...sala, apodo: primero });
  const paginas = [anfitrion];
  for (const apodo of resto) {
    const p = await persona();
    await entrar(p, codigo, apodo);
    paginas.push(p);
  }
  await jugadores(anfitrion, apodos.length);
  await boton(anfitrion, 'Empezar partida').click();
  for (const p of paginas) await expect(cartas(p)).toHaveCount(7);
  return { paginas, codigo };
}

async function deQuienEsElTurno(paginas: Page[]): Promise<Page | null> {
  let actual: Page | null = null;
  await expect
    .poll(
      async () => {
        if (await campeon(paginas[0]!).isVisible()) return true;
        for (const p of paginas) if (await miTurno(p).isVisible()) actual = p;
        return !!actual;
      },
      { intervals: [50, 100, 200] },
    )
    .toBe(true);
  return actual;
}

/** Lo que cambia con cualquier jugada propia: el turno, las cartas o el haber robado una que sirve. */
const huella = async (p: Page) =>
  p.evaluate(() => {
    const main = document.querySelector('main');
    const pasa = [...document.querySelectorAll('button')].some((b) => b.textContent === 'Pasar');
    return `${main?.getAttribute('data-turno')}:${document.querySelectorAll('[data-carta]').length}:${pasa}`;
  });

const sirven = (p: Page) => p.locator('[data-carta][aria-disabled="false"]');

/** Juega como una persona: la primera carta que sirva; si no, pasa o roba. `gritar`: enciende «¡Última!» cuando toca. */
async function jugarTurno(p: Page, gritar = true) {
  const antes = await huella(p);
  if (await sirven(p).count()) {
    if (gritar && (await cartas(p).count()) === 2) await ultima(p).click();
    // En abanico cada carta tapa parte de la anterior: se toca por su orilla.
    await sirven(p).first().click({ position: { x: 8, y: 24 } });
    const color = p.getByRole('group', { name: 'Elige el color' });
    if (await color.isVisible()) await color.getByRole('button').first().click();
  } else if (await boton(p, 'Pasar').isVisible()) {
    await boton(p, 'Pasar').click();
  } else {
    // El mazo de la mesa también dice «Robar».
    await boton(p, /^Robar/).first().click();
  }
  await expect.poll(() => huella(p), { intervals: [50, 100, 200] }).not.toBe(antes);
}

/**
 * El mismo jugador dentro de la página, tocando los mismos botones: con un toque de Playwright por jugada
 * no cabe en el minuto. Con `suelta: false` solo roba y pasa: así la partida se cierra pronto.
 */
const automatico = (p: Page, suelta: boolean) =>
  p.evaluate((suelta) => {
    const id = setInterval(() => {
      const titulo = document.querySelector('main h1')?.textContent ?? '';
      if (titulo === 'Fin de la partida') return clearInterval(id);
      if (!titulo.includes('¡Tu turno!') || document.querySelector('main[aria-busy]')) return;
      const uno = (selector: string) => document.querySelector<HTMLButtonElement>(selector);
      const color = uno('[aria-label="Elige el color"] button');
      if (color) return color.click();
      const carta = suelta ? uno('button[data-carta][aria-disabled="false"]') : null;
      if (carta) {
        const grito = uno('button[aria-label="¡Última!"]:enabled[aria-pressed="false"]');
        if (grito && document.querySelectorAll('[data-carta]').length === 2) return grito.click();
        return carta.click();
      }
      [...document.querySelectorAll<HTMLButtonElement>('button:enabled')].find((b) => /^(Pasar|Robar)/.test(b.textContent!))?.click();
    }, 50);
  }, suelta);

/** Las primeras jugadas con toques de verdad; el resto, el jugador de la página. */
async function jugarHastaElFinal(paginas: Page[]) {
  for (let turno = 0; turno < 6; turno++) await jugarTurno((await deQuienEsElTurno(paginas))!);
  for (const [i, p] of paginas.entries()) await automatico(p, i === 0);
  for (const p of paginas) await expect(campeon(p)).toBeVisible({ timeout: 120_000 });
}

const cerrarCapa = async (p: Page) => {
  const capa = p.getByRole('dialog', { name: /Gana|Ganaste/ });
  if (await capa.isVisible()) await capa.getByRole('button', { name: 'Cerrar' }).click();
  await expect(capa).toHaveCount(0);
};

test('crear en dos toques y entrar con código', async ({ persona }) => {
  const ana = await persona();
  await ana.goto('ocho-locos/');
  await boton(ana, 'Crear sala').click();
  await expect(titulo(ana, 'Crear sala')).toBeVisible();
  await capturar(ana, 'crear');
  await boton(ana, 'Crear sala').click();
  await jugadores(ana, 1);
  const codigo = (await ana.locator('strong').first().innerText()).trim();

  const beto = await persona();
  await beto.goto('ocho-locos/');
  await boton(beto, /^Entrar con código/).click();
  await beto.getByLabel('Código de la sala').fill(codigo);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await jugadores(ana, 2);
  await expect(beto.getByRole('list', { name: 'Reglas de la sala' }).getByText('30 segundos por turno')).toBeVisible();
  await capturar(ana, 'espera');
});

test('partida completa entre tres, marcador y otra partida', async ({ persona }) => {
  const { paginas } = await empezar(persona, ['Ana', 'Beto', 'Caro']);
  await jugarHastaElFinal(paginas);
  const ana = paginas[0]!;
  for (const p of paginas) await cerrarCapa(p);
  await expect(ana.getByRole('region', { name: 'Marcador de la sala' }).getByLabel('1 partida ganada')).toBeVisible();
  await expect(ana.getByRole('region', { name: 'Se quedaron con cartas' }).getByRole('listitem').first()).toBeVisible();
  await capturar(ana, 'final');

  // Al recargar con la partida terminada, el final sale de frente y sin volver a celebrar.
  await paginas[1]!.reload();
  await expect(campeon(paginas[1]!)).toBeVisible();
  await expect(paginas[1]!.getByRole('dialog')).toHaveCount(0);

  await boton(ana, 'Otra partida').click();
  for (const p of paginas) await expect(cartas(p)).toHaveCount(7);
  // La copa sale junto a su nombre en las pantallas de los demás.
  await expect.poll(async () => (await ana.getByTitle('Partidas ganadas').count()) + (await paginas[1]!.getByTitle('Partidas ganadas').count())).toBeGreaterThan(0);
});

test('la tele como tablero no recibe manos, y quien mira tampoco', async ({ persona }) => {
  const tele = await persona('grande');
  const codigo = await crear(tele);
  const ana = await persona();
  const beto = await persona();
  await entrar(ana, codigo, 'Ana');
  await entrar(beto, codigo, 'Beto');
  await jugadores(tele, 2);
  await boton(tele, 'Empezar partida').click();
  for (const p of [ana, beto]) await expect(cartas(p)).toHaveCount(7);
  await expect(tele.getByRole('list', { name: 'Los demás' }).getByRole('listitem')).toHaveCount(2);
  await expect(cartas(tele)).toHaveCount(0);
  await expect(tele.getByText(`Sala ${codigo}`)).toBeVisible();

  const eli = await persona();
  await eli.goto(`ocho-locos/#sala=${codigo}`);
  await boton(eli, 'Solo mirar').click();
  await expect(boton(eli, 'Sentarme')).toBeVisible();
  await expect(cartas(eli)).toHaveCount(0);
  await jugarTurno((await deQuienEsElTurno([ana, beto]))!);
});

test('parejas: avisa lo que falta, mezcla, y gana la pareja', async ({ persona }) => {
  const ana = await persona();
  const codigo = await crear(ana, { apodo: 'Ana', parejas: true });
  const paginas = [ana];
  for (const apodo of ['Beto', 'Caro']) {
    const p = await persona();
    await entrar(p, codigo, apodo);
    paginas.push(p);
  }
  await jugadores(ana, 3);
  await expect(ana.getByText('En parejas se juega de 4, 6 u 8: falta 1.')).toBeVisible();
  await expect(boton(ana, 'Empezar partida')).toBeDisabled();
  const dani = await persona();
  await entrar(dani, codigo, 'Dani');
  paginas.push(dani);
  await jugadores(ana, 4);

  const parejas = ana.getByRole('region', { name: 'Parejas' });
  const antes = await parejas.getByRole('listitem').allInnerTexts();
  await capturar(ana, 'espera-parejas');
  await boton(ana, 'Mezclar parejas').click();
  await expect.poll(() => parejas.getByRole('listitem').allInnerTexts()).not.toEqual(antes);
  await boton(ana, 'Empezar partida').click();
  for (const p of paginas) await expect(p.getByText('tu pareja', { exact: true })).toBeVisible();

  await jugarHastaElFinal(paginas);
  for (const p of paginas) await cerrarCapa(p);
  await expect(campeon(ana)).toBeVisible();
  await expect(ana.getByRole('list', { name: 'Ganadores' }).getByRole('listitem')).toHaveCount(2);
  await capturar(ana, 'final-parejas');
});

test('«¡Última!» y «¡Pillado!» entre dos pantallas', async ({ persona }) => {
  const { paginas } = await empezar(persona, ['Ana', 'Beto']);
  /** Juega hasta que alguien tenga dos cartas, su turno y una que sirva. */
  const hastaQuedarConUna = async () => {
    for (let turno = 0; turno < 300; turno++) {
      const actual = (await deQuienEsElTurno(paginas))!;
      if ((await cartas(actual).count()) === 2 && (await sirven(actual).count())) {
        return { actual, otro: paginas.find((p) => p !== actual)! };
      }
      await jugarTurno(actual);
    }
    throw new Error('Nadie llegó a dos cartas');
  };

  // Sin gritar: el otro lo pilla y roba dos.
  const primero = await hastaQuedarConUna();
  await jugarTurno(primero.actual, false);
  await pillado(primero.otro).click();
  await expect(cartas(primero.actual)).toHaveCount(3);
  await expect(pillado(primero.otro)).toHaveCount(0);

  // Gritando: el botón sale igual, y quien acusa roba una.
  const segundo = await hastaQuedarConUna();
  const suyas = await cartas(segundo.otro).count();
  await jugarTurno(segundo.actual, true);
  await expect(segundo.otro.getByText(/grita ¡Última!/)).toBeAttached();
  await pillado(segundo.otro).click();
  await expect(cartas(segundo.otro)).toHaveCount(suyas + 1);
  await expect(cartas(segundo.actual)).toHaveCount(1);
});

test('recargar devuelve la misma mano, los emotes llegan y otro sigue si se va quien dirige', async ({ persona }) => {
  const { paginas } = await empezar(persona, ['Ana', 'Beto', 'Caro']);
  const [ana, beto, caro] = paginas as [Page, Page, Page];

  await boton(beto, 'Emotes').click();
  const emotes = beto.getByRole('dialog', { name: 'Emotes' });
  await emotes.getByRole('list', { name: 'Caras' }).getByRole('button').first().click();
  await expect(caro.locator('[data-burbuja][data-emote-n="0"]')).toBeVisible();

  const antes = await mano(beto);
  await beto.reload();
  await expect(cartas(beto)).toHaveCount(antes.length);
  expect(await mano(beto)).toEqual(antes);
  // Quien dirige recarga y sigue dirigiendo, con su mano.
  const suya = await mano(ana);
  await ana.reload();
  await expect(cartas(ana)).toHaveCount(suya.length);
  expect(await mano(ana)).toEqual(suya);

  // Con el turno en otra persona, se cae quien dirige.
  for (let turno = 0; turno < 20 && (await deQuienEsElTurno(paginas)) === ana; turno++) await jugarTurno(ana);
  const manos = [await mano(beto), await mano(caro)];
  const cdp = await ana.context().newCDPSession(ana);
  void cdp.send('Page.crash').catch(() => {});
  await expect(beto.getByText(/Ahora (tu pantalla dirige|dirige)/).first()).toBeVisible({ timeout: 45_000 });
  await expect(caro.getByText(/Ahora (tu pantalla dirige|dirige)/).first()).toBeVisible({ timeout: 45_000 });
  expect([await mano(beto), await mano(caro)]).toEqual(manos);
  await jugarTurno((await deQuienEsElTurno([beto, caro]))!);
});

test('con teclado, el foco se queda en la mano al jugar', async ({ persona }) => {
  const { paginas } = await empezar(persona, ['Ana', 'Beto']);
  for (let turno = 0; turno < 20; turno++) {
    const p = (await deQuienEsElTurno(paginas))!;
    // Un número: sin elegir color y sin cambiar nada más.
    const carta = sirven(p).filter({ has: p.locator('svg[data-tipo="numero"]') });
    if ((await cartas(p).count()) > 2 && (await carta.count())) {
      const cuantas = await cartas(p).count();
      await carta.first().press('Enter');
      await expect(cartas(p)).toHaveCount(cuantas - 1);
      await expect(p.locator('[data-carta]:focus')).toHaveCount(1);
      return;
    }
    await jugarTurno(p);
  }
  throw new Error('Nunca hubo un número que jugar');
});
