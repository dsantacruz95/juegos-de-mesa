// La escena de Ludo y su versión 2D en el banco (`escena.html`), sin salas ni red.
import { expect, test, type Page } from '@playwright/test';
import type { EscenaLudo, Medidas } from '../../src/juegos/ludo/escena/tipos';

type Ventana = typeof window & {
  api: { tirar(n: number): void; lanzar(objeto: number, a: number): void; repintar(): void };
  montar(montada: boolean): void;
  contextos: WebGL2RenderingContext[];
};
type ConEscena = HTMLElement & { escena: EscenaLudo };

const PAGINA = '[data-escena]';
const LIENZO = '[data-escena] > div[aria-hidden]';

const medidas = (page: Page): Promise<Medidas> => page.locator(LIENZO).evaluate((e) => (e as ConEscena).escena.medidas());
const cuadros = async (page: Page) => (await medidas(page)).cuadros;
const tirar = (page: Page, n: number) => page.evaluate((x) => (window as Ventana).api.tirar(x), n);
const libre = (page: Page) => expect(page.locator(PAGINA)).toHaveAttribute('data-guion', 'libre', { timeout: 20_000 });

/** Deja de dibujar: en unos instantes no suma ningún cuadro. */
async function quieta(page: Page): Promise<void> {
  await expect(async () => {
    const antes = await cuadros(page);
    await page.waitForTimeout(400);
    expect(await cuadros(page)).toBe(antes);
  }).toPass({ timeout: 20_000 });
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

/** Guarda los contextos 3D que se vayan creando, para saber cuántos siguen vivos. */
const contarContextos = (page: Page) =>
  page.addInitScript(() => {
    const ventana = window as Ventana;
    ventana.contextos = [];
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      const contexto = (original as (...x: unknown[]) => unknown).apply(this, a) as WebGL2RenderingContext;
      if (a[0] === 'webgl2' && contexto && !ventana.contextos.includes(contexto)) ventana.contextos.push(contexto);
      return contexto;
    } as typeof original;
  });
const vivos = (page: Page) => page.evaluate(() => (window as Ventana).contextos.filter((c) => !c.isContextLost()).length);

async function abrir(page: Page, consulta = 'quieta', escena: '3d' | '2d' = '3d'): Promise<string[]> {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !consulta.includes('sinwebgl') && errores.push(m.text()));
  await page.goto(`tests/ludo/escena.html?${consulta}`);
  await expect(page.locator(`[data-escena="${escena}"]`)).toBeVisible({ timeout: 40_000 });
  return errores;
}

const fichas = (page: Page) => page.getByRole('group', { name: /Sacaste/ }).getByRole('button');

test.beforeEach(async ({ page }) => {
  // Con 4 núcleos, como en GitHub, un equipo táctil arranca en calidad baja: aquí lo decide cada prueba.
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 8 }));
});

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 780],
  [640, 360],
  [1366, 768],
  [1920, 1080],
] as const;

for (const [letra, escena] of [
  ['', '3d'],
  ['Verdana', '3d'],
  ['', '2d'],
] as const) {
  test(`cabe en su hueco en cada tamaño, en ${escena}${letra && ` (${letra})`}`, async ({ page }) => {
    // En GitHub lo dibuja el procesador.
    test.setTimeout(300_000);
    await alRitmo(page, 16);
    for (const [width, height] of TAMANOS) {
      const donde = `${width}×${height}`;
      await page.setViewportSize({ width, height });
      const errores = await abrir(page, escena === '2d' ? 'sinwebgl' : 'quieta', escena);
      if (letra) await page.addStyleTag({ content: `* { font-family: ${letra} !important; letter-spacing: 0.045em; }` });
      await expect(fichas(page).first()).toBeVisible();
      await expect(async () => {
        const hueco = (await page.locator('[data-zona="tablero"]').boundingBox())!;
        const caja =
          escena === '3d'
            ? (await medidas(page)).tablero
            : await page.locator(`${LIENZO} svg`).first().evaluate((e) => {
                const r = e.getBoundingClientRect();
                return { x: r.x, y: r.y, ancho: r.width, alto: r.height };
              });
        expect(caja.x, donde).toBeGreaterThanOrEqual(hueco.x - 1);
        expect(caja.y, donde).toBeGreaterThanOrEqual(hueco.y - 1);
        expect(caja.x + caja.ancho, donde).toBeLessThanOrEqual(hueco.x + hueco.width + 1);
        expect(caja.y + caja.alto, donde).toBeLessThanOrEqual(hueco.y + hueco.height + 1);
        // Y lo llena: al menos por un lado.
        expect(Math.max(caja.ancho / hueco.width, caja.alto / hueco.height), donde).toBeGreaterThan(0.95);
      }).toPass({ timeout: 10_000 });
      // Los botones de las fichas: dentro de la ventana, de 44 px o más y sin pisarse.
      const botones = await fichas(page).evaluateAll((lista) => lista.map((b) => b.getBoundingClientRect().toJSON() as DOMRect));
      expect(botones.length, donde).toBeGreaterThan(1);
      botones.forEach((b, i) => {
        expect(Math.min(b.width, b.height), donde).toBeGreaterThanOrEqual(43.9);
        expect(b.left >= -0.5 && b.top >= -0.5 && b.right <= width + 0.5 && b.bottom <= height + 0.5, donde).toBe(true);
        for (const o of botones.slice(i + 1)) expect(b.left < o.right && o.left < b.right && b.top < o.bottom && o.top < b.bottom, donde).toBe(false);
      });
      expect(errores, donde).toEqual([]);
    }
  });
}

test('data-guion y data-turno cuentan cuándo se puede jugar', async ({ page }) => {
  await alRitmo(page, 16);
  const errores = await abrir(page, 'quieta&momento=tira');
  await libre(page);
  await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '40');
  await page.getByRole('button', { name: 'Tirar el dado' }).click();
  await expect(page.locator(PAGINA)).toHaveAttribute('data-guion', 'ocupado');
  await libre(page);
  await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '41');
  expect(errores).toEqual([]);
});

test('al entrar, el guion sigue por donde iba según la hora del estado', async ({ page }) => {
  // El dado salió hace 9 s de la hora del estado: ya se contó, aunque los relojes no se parezcan.
  await abrir(page, 'sinwebgl', '2d');
  await libre(page);
  await expect(fichas(page).first()).toBeVisible();
  // Recién salido, todavía rueda.
  await abrir(page, 'sinwebgl&hace=100', '2d');
  await expect(page.locator(PAGINA)).toHaveAttribute('data-guion', 'ocupado');
  await expect(fichas(page)).toHaveCount(0);
  await libre(page);
});

test('contexto perdido: pasa a 2D con la misma partida', async ({ page }) => {
  await alRitmo(page, 16);
  const errores = await abrir(page);
  const nombres = () => fichas(page).evaluateAll((l) => l.map((b) => b.getAttribute('aria-label')));
  await expect(fichas(page).first()).toBeVisible();
  const antes = await nombres();
  await page.locator(`${LIENZO} canvas`).evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('[data-escena="2d"]')).toBeVisible();
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator(`${LIENZO} svg`).first()).toBeVisible();
  await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '40');
  expect(await nombres()).toEqual(antes);
  await fichas(page).first().click();
  await libre(page);
  await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '41');
  expect(errores).toEqual([]);
});

test('sin WebGL: se juega en 2D', async ({ page }) => {
  const errores = await abrir(page, 'sinwebgl&momento=tira', '2d');
  await expect(page.locator('canvas')).toHaveCount(0);
  await page.getByRole('button', { name: 'Tirar el dado' }).click();
  await libre(page);
  await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '41');
  expect(errores).toEqual([]);
});

for (const [ritmo, final] of [
  [40, '3d'],
  [120, '2d'],
] as const) {
  test(`cuadros de ${ritmo} ms: ${final === '3d' ? 'baja la calidad' : 'se rinde y queda la versión 2D'}`, async ({ page }) => {
    test.setTimeout(180_000);
    await alRitmo(page, ritmo);
    await contarContextos(page);
    // Pantalla chica: sin tarjeta gráfica, como en GitHub, cada cuadro de verdad cuesta mucho más.
    await page.setViewportSize({ width: 640, height: 360 });
    // Con fichas por elegir saltan sin parar: hay cuadros seguidos que medir.
    await page.goto('tests/ludo/escena.html');
    if (final === '3d') {
      await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 40_000 });
      // Si nadie toca nada, a los 12 s deja de dibujar; un equipo muy lento no llega antes a los cuadros que se miden.
      let x = 0;
      const calidad = async () => {
        await page.mouse.move(10 + (x++ % 2), 10);
        return (await medidas(page)).calidad;
      };
      await expect.poll(calidad, { timeout: 90_000 }).toBe('baja');
    } else {
      // Se llegó a montar en 3D y después se soltó: antes de cargar también se ve en 2D.
      await expect.poll(() => page.evaluate(() => (window as Ventana).contextos.length), { timeout: 40_000 }).toBeGreaterThan(0);
      await expect.poll(() => vivos(page), { timeout: 60_000 }).toBe(0);
      await expect(page.locator('[data-escena="2d"]')).toBeVisible();
      await expect(page.locator('canvas')).toHaveCount(0);
    }
    await expect(fichas(page).first()).toBeVisible();
    await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '40');
  });
}

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('nada se mueve solo, y la jugada aparece hecha', async ({ page }) => {
    await alRitmo(page, 16);
    const errores = await abrir(page, '');
    expect((await medidas(page)).movimientoReducido).toBe(true);
    // Con fichas por elegir y sin `quieta`: ni saltos ni saludos.
    await quieta(page);
    await fichas(page).first().click();
    await libre(page);
    await page.evaluate(() => (window as Ventana).api.lanzar(0, 2));
    await quieta(page);
    expect(errores).toEqual([]);
  });
});

test.describe('con movimiento', () => {
  test.use({ contextOptions: { reducedMotion: 'no-preference' } });
  test.beforeEach(({ page }) => alRitmo(page, 16));

  test('en reposo no dibuja, ni porque la pantalla se repinte', async ({ page }) => {
    const errores = await abrir(page, 'quieta&momento=espera');
    await quieta(page);
    const antes = await cuadros(page);
    for (let i = 0; i < 5; i++) await page.evaluate(() => (window as Ventana).api.repintar());
    await page.waitForTimeout(500);
    expect(await cuadros(page)).toBe(antes);
    // Sin tarjeta gráfica caben pocos cuadros en un vuelo: basta con que despierte.
    await page.evaluate(() => (window as Ventana).api.lanzar(3, 2));
    await expect.poll(() => cuadros(page)).toBeGreaterThan(antes + 1);
    await quieta(page);
    await tirar(page, 6);
    await libre(page);
    await expect(page.locator(PAGINA)).toHaveAttribute('data-turno', '41');
    expect(errores).toEqual([]);
  });

  test('esperando sin toques deja de dibujar, y un toque la despierta en el acto', async ({ page }) => {
    const errores = await abrir(page, 'momento=tira');
    await libre(page);
    // El dado flota: hay cuadros todo el rato, hasta que pasan unos 12 s sin nada.
    await quieta(page);
    const antes = await cuadros(page);
    // Ni gestos sueltos.
    await page.waitForTimeout(5_000);
    expect(await cuadros(page)).toBe(antes);
    await page.mouse.move(5, 5);
    await expect.poll(() => cuadros(page)).toBeGreaterThan(antes + 1);
    expect(errores).toEqual([]);
  });

  test('con la pestaña oculta no dibuja, y al volver sigue', async ({ page }) => {
    await abrir(page);
    const ocultar = (oculta: boolean) =>
      page.evaluate((si) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
        document.dispatchEvent(new Event('visibilitychange'));
      }, oculta);
    await ocultar(true);
    const antes = await cuadros(page);
    await page.evaluate(() => (window as Ventana).api.lanzar(1, 2));
    await page.waitForTimeout(600);
    expect(await cuadros(page)).toBe(antes);
    await ocultar(false);
    await expect.poll(() => cuadros(page)).toBeGreaterThan(antes + 1);
  });
});

test('entrar y salir diez veces no deja nada en memoria', async ({ page }) => {
  test.setTimeout(300_000);
  await alRitmo(page, 16);
  await contarContextos(page);
  const errores = await abrir(page);
  for (let i = 0; i < 10; i++) {
    // Que haya de todo creado: también un objeto en el aire.
    await page.evaluate((n) => (window as Ventana).api.lanzar(n % 5, 2), i);
    const escena = await page.locator(LIENZO).evaluateHandle((e) => (e as ConEscena).escena);
    await page.evaluate(() => (window as Ventana).montar(false));
    await expect(page.locator('canvas')).toHaveCount(0);
    const m = await escena.evaluate((e) => e.medidas());
    expect([m.geometrias, m.texturas]).toEqual([0, 0]);
    await page.evaluate(() => (window as Ventana).montar(true));
    await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 40_000 });
    await expect(page.locator('canvas')).toHaveCount(1);
  }
  expect(await vivos(page)).toBe(1);
  expect(errores).toEqual([]);
});
