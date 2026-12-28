// La escena de BINGO y su versión 2D en el banco (`escena.html`), sin salas ni red.
import { expect, test, type Page } from '@playwright/test';
import type { EscenaBingo, Medidas } from '../../src/juegos/bingo/escena/tipos';

type Ventana = typeof window & {
  api: {
    sacar(n: number): void;
    marcas(marcas: number, pendientes?: number): void;
    figura(figura: string): void;
    nueva(): void;
    montar(montada: boolean): void;
    sonido: Record<string, () => void>;
  };
  contextos: WebGL2RenderingContext[];
  osciladores: number;
};

const LIENZO = '[data-escena] > div[aria-hidden]:last-child';
const TODAS = 2 ** 25 - 1;

const medidas = (page: Page): Promise<Medidas> =>
  page.locator(LIENZO).evaluate((e) => (e as HTMLElement & { escena: EscenaBingo }).escena.medidas());
const cuadros = async (page: Page) => (await medidas(page)).cuadros;
const sacar = (page: Page, n: number) => page.evaluate((x) => (window as Ventana).api.sacar(x), n);
const marcar = (page: Page, marcas: number, pendientes = 0) =>
  page.evaluate(([m, p]) => (window as Ventana).api.marcas(m!, p), [marcas, pendientes]);

/** Deja de dibujar: en unos instantes no suma ningún cuadro. */
async function quieta(page: Page, plazo = 10_000): Promise<void> {
  await expect(async () => {
    const antes = await cuadros(page);
    await page.waitForTimeout(400);
    expect(await cuadros(page)).toBe(antes);
  }).toPass({ timeout: plazo });
}

/** Cuadros que dicen haber tardado `ms`: sin tarjeta gráfica, el equipo real no decide la prueba. */
async function alRitmo(page: Page, ms: number): Promise<void> {
  await page.addInitScript((paso) => {
    const original = window.requestAnimationFrame.bind(window);
    let real = 0;
    let marca = 1_000;
    window.requestAnimationFrame = (listo) =>
      original((ahora) => {
        if (ahora !== real) marca += paso;
        real = ahora;
        listo(marca);
      });
  }, ms);
}

async function abrir(page: Page, consulta = '', escena: '3d' | '2d' = '3d'): Promise<string[]> {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !consulta.includes('sinwebgl') && errores.push(m.text()));
  await page.goto(`escena.html?${consulta}`);
  await expect(page.locator(`[data-escena="${escena}"]`)).toBeVisible({ timeout: 30_000 });
  return errores;
}

/** Los núcleos los pone la prueba: con 4 o menos, como los de GitHub, un equipo táctil arranca en calidad baja. */
const conNucleos = (page: Page, nucleos: number) =>
  page.addInitScript((n) => Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => n }), nucleos);

test.beforeEach(({ page }) => conNucleos(page, 8));

test.describe('con movimiento', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test.beforeEach(({ page }) => alRitmo(page, 16));

  test('jugador: en reposo no dibuja, y la escena solo tiene la bolilla actual', async ({ page }) => {
    const errores = await abrir(page);
    await quieta(page);
    const { texturas } = await medidas(page);
    await sacar(page, 7);
    await quieta(page);
    await sacar(page, 41);
    await quieta(page);
    const m = await medidas(page);
    expect(m.bolilla).toBe(41);
    // Sin bombo: nada dice qué salió antes.
    expect(m.enBombo).toBe(75);
    expect(m.girando).toBe(false);
    await expect(page.locator('[data-zona="bolilla"] b')).toHaveText(['41']);
    await sacar(page, 3);
    await quieta(page);
    // Ni una textura por bolilla guardada.
    expect((await medidas(page)).texturas).toBeLessThanOrEqual(texturas + 3);
    await page.evaluate(() => (window as Ventana).api.nueva());
    await expect.poll(async () => (await medidas(page)).bolilla).toBeNull();
    expect(errores).toEqual([]);
  });

  test('cantador: mezcla, saca, el bombo descansa a los 10 s y vuelve a arrancar', async ({ page }) => {
    test.setTimeout(60_000);
    const errores = await abrir(page, 'vista=cantador');
    expect((await medidas(page)).girando).toBe(true);
    await sacar(page, 41);
    await expect.poll(async () => (await medidas(page)).enBombo).toBe(74);
    await page.waitForTimeout(5_000);
    expect((await medidas(page)).girando).toBe(true);
    await expect.poll(async () => (await medidas(page)).girando, { timeout: 15_000 }).toBe(false);
    await quieta(page);
    await sacar(page, 7);
    await expect.poll(async () => (await medidas(page)).girando).toBe(true);
    expect(errores).toEqual([]);
  });

  test('en un equipo modesto el bombo solo gira para mezclar', async ({ page }) => {
    test.setTimeout(60_000);
    await conNucleos(page, 4);
    const errores = await abrir(page, 'vista=cantador');
    await expect.poll(() => cuadros(page)).toBeGreaterThan(0);
    const m = await medidas(page);
    expect([m.calidad, m.girando]).toEqual(['baja', false]);
    await sacar(page, 41);
    await expect.poll(async () => (await medidas(page)).girando).toBe(true);
    await expect.poll(async () => (await medidas(page)).girando).toBe(false);
    expect((await medidas(page)).enBombo).toBe(74);
    // Las bolillas se asientan y deja de dibujar.
    await quieta(page, 20_000);
    expect(errores).toEqual([]);
  });

  test('con la pestaña oculta no dibuja, y al volver sigue', async ({ page }) => {
    await abrir(page, 'vista=cantador');
    const ocultar = (oculta: boolean) =>
      page.evaluate((si) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
        document.dispatchEvent(new Event('visibilitychange'));
      }, oculta);
    await ocultar(true);
    const antes = await cuadros(page);
    await sacar(page, 12);
    await page.waitForTimeout(600);
    expect(await cuadros(page)).toBe(antes);
    await ocultar(false);
    await expect.poll(() => cuadros(page)).toBeGreaterThan(antes + 5);
  });

  test('reducir movimiento en vivo detiene el bombo y deja todo en su sitio', async ({ page }) => {
    await abrir(page, 'vista=cantador');
    await sacar(page, 41);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(async () => (await medidas(page)).movimientoReducido).toBe(true);
    await quieta(page, 3_000);
    const m = await medidas(page);
    expect([m.girando, m.enBombo]).toEqual([false, 74]);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await sacar(page, 7);
    await expect.poll(async () => (await medidas(page)).girando).toBe(true);
  });
});

for (const [ritmo, final, calidad] of [
  [40, '3d', 'baja'],
  [120, '2d', ''],
] as const) {
  test.describe(`cuadros de ${ritmo} ms`, () => {
    test.use({ contextOptions: { reducedMotion: 'no-preference' } });
    test(final === '3d' ? 'baja la calidad' : 'se rinde y queda la versión 2D', async ({ page }) => {
      test.setTimeout(60_000);
      await alRitmo(page, ritmo);
      // En la espera el objetivo se llena en bucle: hay cuadros seguidos que medir.
      await page.goto('escena.html?vista=espera');
      if (final === '3d') {
        await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 30_000 });
        await expect.poll(async () => (await medidas(page)).calidad, { timeout: 40_000 }).toBe(calidad);
      } else {
        await expect(page.locator('[data-escena="2d"] canvas')).toHaveCount(0, { timeout: 40_000 });
        await expect(page.locator('[data-zona="objetivo"] i').first()).toBeVisible();
        await page.waitForTimeout(500);
        await expect(page.locator('canvas')).toHaveCount(0);
      }
    });
  });
}

test('contexto perdido: pasa a 2D sin errores', async ({ page }) => {
  const errores = await abrir(page);
  await marcar(page, TODAS);
  await expect(page.locator('[data-casilla] > span').first()).toBeHidden();
  await page.locator(`${LIENZO} canvas`).evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('[data-escena="2d"]')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('[data-casilla] > span').first()).toBeVisible();
  expect(errores).toEqual([]);
});

test('sin WebGL: todo en 2D', async ({ page }) => {
  const errores = await abrir(page, 'vista=juega&sinwebgl', '2d');
  await sacar(page, 52);
  await marcar(page, 1, 2);
  await expect(page.locator('[data-zona="bolilla"]')).toHaveAttribute('aria-label', 'Bolilla G 52');
  await expect(page.locator('[data-zona="bolilla"] b')).toBeVisible();
  await expect(page.locator('[data-zona="bombo"] svg')).toBeVisible();
  await expect(page.locator('[data-zona="objetivo"] i[data-pedida]').first()).toBeVisible();
  const fases = page.locator('[data-casilla] > span');
  await expect(fases.nth(0)).toHaveAttribute('data-fase', 'puesta');
  await expect(fases.nth(1)).toHaveAttribute('data-fase', 'aire');
  await expect(fases.nth(2)).toHaveAttribute('data-fase', 'nada');
  await expect(fases.nth(2)).toHaveCSS('opacity', '0');
  expect(errores).toEqual([]);
});

test('entrar y salir varias veces no deja nada en memoria', async ({ page }) => {
  // Monta el bombo siete veces, y en GitHub lo dibuja el procesador.
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const ventana = window as Ventana;
    ventana.contextos = [];
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      const contexto = (original as (...x: unknown[]) => unknown).apply(this, a) as WebGL2RenderingContext;
      if (a[0] === 'webgl2' && !ventana.contextos.includes(contexto)) ventana.contextos.push(contexto);
      return contexto;
    } as typeof original;
  });
  await abrir(page, 'vista=juega');
  for (let i = 0; i < 6; i++) {
    await sacar(page, i + 1);
    const escena = await page.locator(LIENZO).evaluateHandle((e) => (e as HTMLElement & { escena: EscenaBingo }).escena);
    await page.evaluate(() => (window as Ventana).api.montar(false));
    await expect(page.locator('canvas')).toHaveCount(0);
    const m = await escena.evaluate((e) => e.medidas());
    expect([m.geometrias, m.texturas]).toEqual([0, 0]);
    await page.evaluate(() => (window as Ventana).api.montar(true));
    await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('canvas')).toHaveCount(1);
  }
  const vivos = await page.evaluate(() => (window as Ventana).contextos.filter((c) => !c.isContextLost()).length);
  expect(vivos).toBe(1);
});

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 844],
  [640, 360],
  [1280, 800],
] as const;

for (const letra of ['', 'Verdana']) {
  test(`fichas sobre sus casillas y textos enteros en cada tamaño${letra && ` (${letra})`}`, async ({ page }) => {
    test.setTimeout(120_000);
    for (const [width, height] of TAMANOS) {
      await page.setViewportSize({ width, height });
      for (const vista of ['jugador', 'mira', 'cantador', 'juega', 'espera']) {
        if (vista === 'juega' && height < 520) continue;
        const donde = `${vista} ${width}×${height}`;
        await abrir(page, `vista=${vista}`);
        if (letra) await page.addStyleTag({ content: `* { font-family: ${letra} !important; }` });
        if (vista !== 'espera') await sacar(page, 69);
        if (vista === 'jugador' || vista === 'juega') {
          await marcar(page, TODAS);
          // Sin moverse y en su sitio: a menos de 1,5 px del centro de su casilla.
          await expect(async () => {
            const { fichas } = await medidas(page);
            const centros = await page.evaluate((lienzo) => {
              const origen = document.querySelector(lienzo)!.getBoundingClientRect();
              return [...document.querySelectorAll('[data-casilla]')].map((e) => {
                const r = e.getBoundingClientRect();
                return [r.left - origen.left + r.width / 2, r.top - origen.top + r.height / 2];
              });
            }, LIENZO);
            const lejos = centros.map(([x, y], i) => (fichas[i] ? Math.hypot(fichas[i]![0] - x!, fichas[i]![1] - y!) : 99));
            expect(Math.max(...lejos), donde).toBeLessThan(1.5);
          }).toPass({ timeout: 5_000 });
        }
        const cortados = await page.evaluate(() => {
          const lista = [...document.querySelectorAll<HTMLElement>('h1, button, .rotulo, .aviso, .van, .letras span, .historial span')];
          return lista
            .filter((e) => {
              const r = e.getBoundingClientRect();
              const caja = e.closest('.caja, .carton')?.getBoundingClientRect();
              return (
                e.scrollWidth > e.clientWidth + 1 ||
                r.left < -0.5 ||
                r.right > innerWidth + 0.5 ||
                (caja !== undefined && (r.left < caja.left - 0.5 || r.right > caja.right + 0.5))
              );
            })
            .map((e) => e.textContent);
        });
        expect(cortados, donde).toEqual([]);
        if (vista === 'jugador') {
          const fondo = await page.locator('.gritar').evaluate((e) => e.getBoundingClientRect().bottom);
          expect(fondo, donde).toBeLessThanOrEqual(height);
        }
      }
    }
  });
}

test('sonidos: cada momento suena, y en silencio ninguno', async ({ page }) => {
  await page.addInitScript(() => {
    const ventana = window as Ventana;
    ventana.osciladores = 0;
    const original = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      ventana.osciladores++;
      return original.call(this);
    };
  });
  await abrir(page);
  const cuantos = await page.evaluate(() => {
    const ventana = window as Ventana;
    const { sonido } = ventana.api;
    sonido.activar!();
    const suena = () =>
      ['mezcla', 'bolilla', 'marcar', 'castigo', 'figura', 'cantan', 'rechazado', 'bingo'].map((nombre) => {
        const antes = ventana.osciladores;
        sonido[nombre]!();
        return ventana.osciladores - antes;
      });
    const conSonido = suena();
    (sonido.silenciar as (si: boolean) => void)(true);
    return { conSonido, callado: suena(), guardado: localStorage.getItem('jdm:bingo:silencio') };
  });
  expect(Math.min(...cuantos.conSonido)).toBeGreaterThan(0);
  expect(cuantos.callado).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
  expect(cuantos.guardado).toBe('1');
});
