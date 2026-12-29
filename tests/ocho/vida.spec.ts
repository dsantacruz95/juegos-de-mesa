// Las animaciones, los carteles y los sonidos de Ocho locos sobre su banco (`vida.tsx`).
// Nada se mide en milisegundos: se espera a `data-vuelos="libre"` y se mira cómo quedó la mesa.
import { expect, test, type Page } from '@playwright/test';

const BANCO = 'tests/ocho/vida.html';
const vuelos = (page: Page) => page.locator('[data-vuelos]');

interface Envio {
  sucesos: Record<string, unknown>[];
  partida?: Record<string, unknown>;
  cartas?: Record<string, number>;
  mano?: number[];
}

/** Envía y dice, en ese mismo instante, si algo salió volando. */
const hacer = (page: Page, envio: Envio) =>
  page.evaluate((e) => {
    (window as unknown as { hacer(x: unknown): void }).hacer(e);
    return document.querySelector<HTMLElement>('[data-vuelos]')?.dataset.vuelos;
  }, envio);

/** Todo aterrizó: nada en la capa ni animaciones de las que terminan solas. */
async function aterrizo(page: Page) {
  await expect(vuelos(page)).toHaveAttribute('data-vuelos', 'libre');
  await expect(vuelos(page).locator('> *')).toHaveCount(0);
}

async function abrir(page: Page, consulta = '') {
  const fallos: string[] = [];
  page.on('pageerror', (e) => fallos.push(e.message));
  await page.goto(`${BANCO}?${consulta}`);
  await expect(page.locator('[data-carta]').first()).toBeVisible();
  return fallos;
}

const turno = (jugadorId: string, id = 41) => ({ id, jugadorId, limite: 1_030_000, robo: false });
const juega = (carta: number, color = 'cian', extra: Record<string, unknown> = {}) => ({ tipo: 'juega', jugadorId: 'j1', carta, color, quedan: 3, ...extra });
const monton = (...arriba: number[]) => ({ descarte: { arriba, total: 15 } });
const roba = (jugadorId: string, cuantas: number, porque = 'turno') => ({ tipo: 'roba', jugadorId, cuantas, porque });

test('el reparto se anima si es nuevo y la mano termina completa', async ({ page }) => {
  await page.goto(`${BANCO}?espera`);
  await expect(page.getByText('Sin mesa')).toBeVisible();
  await page.evaluate(() => (window as unknown as { hacer(x: unknown): void }).hacer({ sucesos: [{ tipo: 'empieza', jugadorId: 'j1' }] }));
  await expect(vuelos(page)).toHaveAttribute('data-vuelos', 'ocupado');
  await aterrizo(page);
  await expect(page.locator('[data-carta]')).toHaveCount(7);
  for (const carta of await page.locator('[data-carta]').all()) await expect(carta).toBeVisible();
});

test('al entrar o recargar con la partida en marcha no se repite nada', async ({ page }) => {
  await abrir(page);
  await expect(vuelos(page)).toHaveAttribute('data-vuelos', 'libre');
  await page.reload();
  await expect(page.locator('[data-carta]')).toHaveCount(7);
  await expect(vuelos(page)).toHaveAttribute('data-vuelos', 'libre');
});

const CASOS: { nombre: string; consulta?: string; envio: Envio; anuncio?: string; fin?(page: Page): Promise<void> }[] = [
  {
    nombre: 'jugar',
    envio: { sucesos: [juega(30)], partida: { ...monton(9, 30), turno: turno('j2') }, cartas: { j1: 3 } },
    fin: (page) => expect(page.locator('[data-tirada="30"]')).toBeVisible(),
  },
  {
    nombre: '8 loco que elige color',
    envio: { sucesos: [juega(97, 'lima')], partida: { ...monton(9, 97), color: 'lima', turno: turno('j2') } },
    fin: (page) => expect(page.getByRole('status', { name: /Color Lima/ })).toBeVisible(),
  },
  {
    nombre: '+2 que se acumula',
    envio: { sucesos: [juega(43, 'cian', { castigo: 6 })], partida: { ...monton(9, 43), castigo: 6, turno: turno('j0') } },
    fin: (page) => expect(page.getByRole('button', { name: 'Robar 6', exact: true })).toBeVisible(),
  },
  {
    nombre: '+4',
    envio: { sucesos: [juega(101, 'ambar', { castigo: 4 })], partida: { ...monton(9, 101), color: 'ambar', castigo: 4, turno: turno('j2') } },
    fin: (page) => expect(page.locator('[data-tirada="101"]')).toBeVisible(),
  },
  { nombre: 'robar una (rival)', envio: { sucesos: [roba('j1', 1)], cartas: { j1: 5 } } },
  {
    nombre: 'robar varias (yo)',
    envio: { sucesos: [roba('j0', 4, 'castigo')], mano: [4, 14, 28, 42, 56, 62, 96, 8, 33, 38, 66], cartas: { j0: 11 } },
    fin: (page) => expect(page.locator('[data-carta]')).toHaveCount(11),
  },
  {
    nombre: 'castigo pagado por un rival',
    envio: { sucesos: [roba('j2', 8, 'castigo')], partida: { turno: turno('j3') }, cartas: { j2: 13 } },
    fin: (page) => expect(page.locator('[data-puesto="j2"]').getByRole('img', { name: '13 cartas' })).toBeVisible(),
  },
  { nombre: 'salta', envio: { sucesos: [juega(20, 'fucsia'), { tipo: 'salta', jugadorId: 'j2' }], partida: { ...monton(9, 20), color: 'fucsia', turno: turno('j3') } }, anuncio: 'salta' },
  {
    nombre: 'vuelta',
    envio: { sucesos: [juega(46), { tipo: 'vuelta', sentido: -1 }], partida: { ...monton(9, 46), sentido: -1, turno: turno('j0') } },
    anuncio: 'vuelta',
    fin: (page) => expect(page.locator('[data-sentido]')).toHaveAttribute('data-sentido', '-1'),
  },
  { nombre: '¡Última!', envio: { sucesos: [juega(30, 'cian', { quedan: 1 }), { tipo: 'grito', jugadorId: 'j1' }], partida: monton(9, 30), cartas: { j1: 1 } }, anuncio: 'grito' },
  {
    nombre: '¡Pillado! acertado',
    consulta: 'una=j3',
    envio: { sucesos: [{ tipo: 'pillado', jugadorId: 'j2', acusadoId: 'j3', cuantas: 2 }, roba('j3', 2)], partida: { ventanas: [] }, cartas: { j3: 3 } },
    anuncio: 'pillado',
    fin: (page) => expect(page.locator('[data-puesto="j3"]').getByRole('img', { name: '3 cartas' })).toBeVisible(),
  },
  { nombre: '¡Pillado! fallado', envio: { sucesos: [{ tipo: 'acusa_mal', jugadorId: 'j2', acusadoId: 'j3', cuantas: 1 }], cartas: { j2: 6 } }, anuncio: 'mal' },
  { nombre: 'barajar de nuevo', envio: { sucesos: [{ tipo: 'baraja' }, roba('j1', 2)], partida: { mazo: 11 } } },
  {
    nombre: 'victoria',
    envio: { sucesos: [juega(30, 'cian', { quedan: 0 }), { tipo: 'gana', ganadores: ['j1'], por: 'sin_cartas' }], partida: { ...monton(9, 30), fase: 'finPartida', turno: null }, cartas: { j1: 0 } },
    fin: (page) => expect(page.getByText('¡Gana Beto!')).toBeVisible(),
  },
  {
    nombre: 'victoria en pareja',
    consulta: 'parejas',
    envio: { sucesos: [{ tipo: 'gana', ganadores: ['j0', 'j3'], por: 'sin_cartas' }], partida: { fase: 'finPartida', turno: null }, mano: [], cartas: { j0: 0 } },
    fin: (page) => expect(page.getByText('¡Ganan tú y Dani!')).toBeVisible(),
  },
];

for (const pantalla of [
  { nombre: 'PC', viewport: { width: 1366, height: 768 } },
  { nombre: 'celular', viewport: { width: 360, height: 700 } },
]) {
  test.describe(pantalla.nombre, () => {
    test.use({ viewport: pantalla.viewport });
    for (const caso of CASOS) {
      test(caso.nombre, async ({ page }) => {
        const fallos = await abrir(page, caso.consulta);
        expect(await hacer(page, caso.envio)).toBe('ocupado');
        if (caso.anuncio) await expect(page.locator(`[data-anuncio="${caso.anuncio}"]`)).toBeVisible();
        await aterrizo(page);
        await caso.fin?.(page);
        if (caso.anuncio) await expect(page.locator('[data-anuncio]')).toHaveCount(0);
        expect(fallos).toEqual([]);
      });
    }
  });
}

test('varias novedades seguidas terminan en el estado real', async ({ page }) => {
  await abrir(page);
  await hacer(page, { sucesos: [juega(101, 'ambar', { castigo: 4 })], partida: { ...monton(9, 101), castigo: 4 } });
  await hacer(page, { sucesos: [roba('j2', 4, 'castigo')], partida: { castigo: 0 }, cartas: { j2: 9 } });
  await hacer(page, { sucesos: [juega(46), { tipo: 'vuelta', sentido: -1 }], partida: { ...monton(101, 46), color: 'cian', sentido: -1 } });
  await aterrizo(page);
  await expect(page.locator('[data-tirada="46"]')).toBeVisible();
  await expect(page.locator('[data-sentido]')).toHaveAttribute('data-sentido', '-1');
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect!.getTiming().iterations !== Infinity && !(a instanceof CSSAnimation)).length)).toBe(0);
});

test('con la pestaña oculta no vuela nada y al volver está lo actual', async ({ page }) => {
  await abrir(page);
  await hacer(page, { sucesos: [juega(101, 'ambar')], partida: monton(9, 101) });
  const oculta = (si: boolean) =>
    page.evaluate((si) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
      document.dispatchEvent(new Event('visibilitychange'));
    }, si);
  await oculta(true);
  await aterrizo(page);
  expect(await hacer(page, { sucesos: [juega(30), { tipo: 'grito', jugadorId: 'j1' }], partida: monton(101, 30) })).toBe('libre');
  await expect(page.locator('[data-anuncio]')).toHaveCount(0);
  await oculta(false);
  await expect(page.locator('[data-tirada="30"]')).toBeVisible();
  await aterrizo(page);
});

test('quedarse con una sin gritar no se nota', async ({ page }) => {
  await abrir(page);
  await hacer(page, { sucesos: [juega(30, 'cian', { quedan: 1 })], partida: monton(9, 30), cartas: { j1: 1 } });
  await expect(page.locator('[data-anuncio]')).toHaveCount(0);
  await expect(vuelos(page).locator('[data-pieza^="onda"]')).toHaveCount(1);
});

test('robar se ve igual sirva la carta o no', async ({ page }) => {
  const piezas = async (envio: Envio) => {
    await abrir(page);
    await hacer(page, envio);
    return vuelos(page).evaluate((capa) => [...capa.children].map((n) => n.outerHTML).join(''));
  };
  // Si sirve, el turno se queda en quien robó; si no, pasa.
  const sirve = await piezas({ sucesos: [roba('j1', 1)], partida: { turno: { ...turno('j1', 40), robo: true } }, cartas: { j1: 5 } });
  const noSirve = await piezas({ sucesos: [roba('j1', 1), { tipo: 'pasa', jugadorId: 'j1' }], partida: { turno: turno('j2') }, cartas: { j1: 5 } });
  expect(sirve).toContain('dorso');
  expect(noSirve).toBe(sirve);
});

test('al quitar la mesa no queda nada volando', async ({ page }) => {
  const fallos = await abrir(page);
  await hacer(page, { sucesos: [juega(101, 'ambar', { castigo: 4 }), roba('j2', 4, 'castigo')], partida: monton(9, 101), cartas: { j2: 9 } });
  await page.evaluate(() => (window as unknown as { quitar(): void }).quitar());
  await expect(page.getByText('Sin mesa')).toBeVisible();
  await expect(vuelos(page)).toHaveCount(0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  expect(fallos).toEqual([]);
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('no vuela nada y están los mismos carteles y textos', async ({ page }) => {
    await abrir(page);
    expect(await hacer(page, CASOS.find((c) => c.nombre === 'salta')!.envio)).toBe('libre');
    const cartel = page.locator('[data-anuncio="salta"]');
    await expect(cartel).toBeVisible();
    await expect(cartel).toContainText('Caro pierde el turno');
    await expect(cartel).toHaveCSS('opacity', '1');
    await expect(cartel).toHaveCount(0);
  });
});

/** Cuenta las voces que se crean, sin depender de que haya parlantes. */
const contarAudio = () => {
  const cuenta = ((window as unknown as { audio: { contextos: number; voces: number } }).audio = { contextos: 0, voces: 0 });
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor() {
      super();
      cuenta.contextos++;
    }
    override createOscillator() {
      cuenta.voces++;
      return super.createOscillator();
    }
  };
};
const audio = (page: Page) => page.evaluate(() => (window as unknown as { audio: { contextos: number; voces: number } }).audio);

test('suena recién después del primer toque, y el silencio se recuerda', async ({ page }) => {
  await page.addInitScript(contarAudio);
  await abrir(page);
  await hacer(page, { sucesos: [juega(30)], partida: monton(9, 30) });
  expect(await audio(page)).toEqual({ contextos: 0, voces: 0 });

  await page.locator('h1').click();
  await hacer(page, { sucesos: [juega(31)], partida: monton(30, 31) });
  await expect.poll(async () => (await audio(page)).voces).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Silenciar' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Activar el sonido' })).toBeVisible();
  await page.locator('h1').click();
  await hacer(page, { sucesos: [juega(32), { tipo: 'grito', jugadorId: 'j1' }], partida: monton(31, 32) });
  await aterrizo(page);
  expect((await audio(page)).voces).toBe(0);
});

test('el ocho tiene sus cuatro poses', async ({ page }) => {
  await page.goto(`${BANCO}?poses`);
  for (const pose of ['contenta', 'furiosa', 'sorprendida', 'dormida']) {
    await expect(page.locator(`[data-pose="${pose}"]`).first()).toBeVisible();
  }
});
