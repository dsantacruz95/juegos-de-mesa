// Emotes en el banco de pantalla: panel, burbujas y silencio en celular y PC.
import { expect, test as base, type Locator, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare const banco: Banco;

const test = base.extend<{ sinErrores: void }>({
  sinErrores: [
    async ({ page }, usar) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
      await usar();
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

const CAPTURAS = process.env.CAPTURAS ?? 'node_modules/.cache/bichos-capturas';
const captura = (page: Page, nombre: string) => page.screenshot({ path: `${CAPTURAS}/emotes-${nombre}.png` });

const TAMANOS = [
  { width: 360, height: 640 },
  { width: 390, height: 780 },
  { width: 1366, height: 768 },
];

const boton = (page: Page) => page.getByRole('button', { name: /^Emotes/ });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Emotes' });
const burbuja = (page: Page, de: string) => page.locator(`[data-burbuja="${de}"]`);
const recibir = (page: Page, de: string, n: number) => page.evaluate(([de, n]) => banco.emoteDe(de, n), [de, n] as const);
const caja = async (donde: Locator) => (await donde.boundingBox())!;

type Caja = Awaited<ReturnType<typeof caja>>;
const seCruzan = (a: Caja, b: Caja) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function dentro(page: Page, donde: Locator) {
  const c = await caja(donde);
  const { width, height } = page.viewportSize()!;
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.y).toBeGreaterThanOrEqual(0);
  expect(c.x + c.width).toBeLessThanOrEqual(width + 0.5);
  expect(c.y + c.height).toBeLessThanOrEqual(height + 0.5);
  return c;
}

const sinDesbordar = async (page: Page) =>
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]),
  ).toEqual([0, 0]);

for (const tamano of TAMANOS) {
  for (const jugadores of [2, 6]) {
    const caso = `${tamano.width}x${tamano.height}-${jugadores}`;

    test(`emotes ${caso}: panel, envío, burbujas en su sitio y silencio`, async ({ page }) => {
      await page.setViewportSize(tamano);
      await page.goto(`tests/bichos/banco.html?jugadores=${jugadores}`);
      const mano = page.getByRole('list', { name: 'Tu mano' });
      const cabecera = page.locator('main > header');
      await expect(mano).toBeVisible();
      await sinDesbordar(page);
      // El turno se sigue leyendo entero con el botón nuevo.
      expect(await page.getByRole('heading', { level: 1 }).evaluate((h) => h.scrollWidth - h.clientWidth)).toBe(0);

      await boton(page).click();
      await expect(panel(page)).toBeVisible();
      const abierto = await dentro(page, panel(page));
      expect(seCruzan(abierto, await caja(mano))).toBe(false);
      expect(seCruzan(abierto, await caja(cabecera))).toBe(false);
      expect(await panel(page).evaluate((e) => [e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight])).toEqual([0, 0]);
      const botones = panel(page).getByRole('button');
      await expect(botones).toHaveCount(23);
      for (const uno of await botones.all()) {
        const { width, height } = await caja(uno);
        expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
      }
      await captura(page, `${caso}-panel`);

      await panel(page).getByRole('button', { name: 'Viti se ríe' }).click();
      await expect(panel(page)).toBeHidden();
      expect(await page.evaluate(() => banco.emotes)).toEqual([0]);

      /** Junto a su lugar, dentro de la pantalla y sin tapar lo que se toca. */
      const enSuSitio = async (de: string) => {
        const globo = await dentro(page, burbuja(page, de));
        const lugar = page.locator(`[data-emote="${de}"], [data-ancla="cuerpo:${de}"]`).first();
        const suyo = await caja(lugar);
        // Con margen: al lado de su nombre o encima de mi cuerpo queda justo fuera.
        expect(seCruzan(globo, { x: suyo.x, y: suyo.y - 12, width: suyo.width + 20, height: suyo.height + 24 })).toBe(true);
        for (const intocable of [mano, cabecera, page.locator('[class*="_barra_"]').last()]) {
          expect(seCruzan(globo, await caja(intocable))).toBe(false);
        }
      };
      if (tamano.width > 900) {
        /** En la mesa, dentro del ancho de su asiento: en otro parecería de otra persona. */
        await recibir(page, 'j1', 10);
        const asiento = await caja(page.locator('[data-emote="j1"]').locator('xpath=ancestor::li[1]'));
        const globo = await caja(burbuja(page, 'j1'));
        expect(globo.x).toBeGreaterThanOrEqual(asiento.x);
        expect(globo.x + globo.width).toBeLessThanOrEqual(asiento.x + asiento.width);
      }
      await enSuSitio('j0');
      await expect(burbuja(page, 'j0').locator('use')).toHaveAttribute('href', '#bx-emote-viti-rie');
      expect(await burbuja(page, 'j0').evaluate((e) => getComputedStyle(e.parentElement!).pointerEvents)).toBe('none');

      const rivales = Array.from({ length: jugadores - 1 }, (_, i) => `j${i + 1}`);
      for (const [i, de] of rivales.entries()) await recibir(page, de, i % 2 ? i : 10 + i);
      for (const de of rivales) await enSuSitio(de);
      await expect(page.locator('[data-emote-dicho]')).toContainText(`${jugadores === 2 ? 'Ana: ¡Uff, por poco!' : 'Eli: '}`);
      await sinDesbordar(page);
      await page.waitForTimeout(700);
      await captura(page, `${caso}-burbujas`);

      // La siguiente reemplaza a la anterior, y todas se van solas.
      await recibir(page, 'j1', 11);
      await expect(burbuja(page, 'j1')).toHaveCount(1);
      await expect(burbuja(page, 'j1')).toContainText('¡Casi!');
      await expect(page.locator('[data-burbuja]')).toHaveCount(0, { timeout: 4_000 });

      await boton(page).click();
      await panel(page).getByRole('button', { name: 'Silenciar emotes' }).click();
      await expect(panel(page).getByRole('button', { name: 'Emotes silenciados' })).toHaveAttribute('aria-pressed', 'true');
      await page.keyboard.press('Escape');
      await recibir(page, 'j1', 11);
      await expect(page.locator('[data-burbuja]')).toHaveCount(0);
      // Se recuerda, y los propios se siguen viendo.
      await page.reload();
      await expect(mano).toBeVisible();
      await recibir(page, 'j1', 11);
      await expect(page.locator('[data-burbuja]')).toHaveCount(0);
      await boton(page).click();
      await panel(page).getByRole('button', { name: '¡Bien jugado!' }).click();
      await expect(burbuja(page, 'j0')).toBeVisible();
    });
  }
}

test('emotes con teclado: foco, Escape sin soltar la carta y recarga sin errores', async ({ page }) => {
  await page.setViewportSize(TAMANOS[0]!);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('tests/bichos/banco.html?mano=10,29,60');
  const carta = page.getByRole('list', { name: 'Tu mano' }).getByRole('button').first();
  await carta.click();
  await boton(page).focus();
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('button', { name: 'Viti se ríe' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toBeHidden();
  await expect(boton(page)).toBeFocused();
  await expect(carta).toHaveAttribute('aria-pressed', 'true');

  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Enter');
    await expect(panel(page).getByRole('button', { name: 'Viti se ríe' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(panel(page)).toBeHidden();
    await expect(boton(page)).toBeFocused();
  }
  await expect(boton(page)).toHaveAccessibleName('Emotes, recargando');
  expect(await burbuja(page, 'j0').locator('div').first().evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
  await captura(page, 'recargando');
  // Abierto se puede silenciar, pero no enviar.
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('button', { name: 'Viti se ríe' })).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => banco.emotes)).toHaveLength(3);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(boton(page)).toHaveAccessibleName('Emotes', { timeout: 4_000 });
});

test('desplazar la página justo cuando se va una burbuja no rompe nada', async ({ page }) => {
  await page.goto('tests/bichos/banco.html?espera');
  await page.evaluate(() => {
    new MutationObserver((cambios) => {
      const seFue = cambios.some((c) => [...c.removedNodes].some((n) => n instanceof HTMLElement && n.matches('[data-burbuja]')));
      if (seFue) window.dispatchEvent(new Event('scroll'));
    }).observe(document.body, { childList: true, subtree: true });
  });
  await recibir(page, 'j1', 2);
  await expect(burbuja(page, 'j1')).toBeVisible();
  await expect(burbuja(page, 'j1')).toHaveCount(0, { timeout: 10_000 });
});

for (const tamano of [TAMANOS[0]!, TAMANOS[2]!]) {
  for (const [nombre, parametros, emisor] of [
    ['espera', 'espera', 'j1'],
    ['final', 'final=j1', 'j2'],
    ['tablero', 'vista=tarde&jugadores=3', 'j1'],
  ] as const) {
    test(`emotes ${tamano.width} en ${nombre}: botón y burbujas`, async ({ page }) => {
      await page.setViewportSize(tamano);
      await page.goto(`tests/bichos/banco.html?${parametros}`);
      await boton(page).click();
      await dentro(page, panel(page));
      await captura(page, `${tamano.width}-${nombre}-panel`);
      await panel(page).getByRole('button', { name: '¡Apúrate pe!' }).click();
      const fila = page.locator(`[data-emote="${emisor}"], [data-ancla="cuerpo:${emisor}"]`).first();
      // En la sala de espera su fila puede quedar más abajo: la burbuja dice entonces quién es.
      if (nombre === 'espera') {
        await recibir(page, emisor, 2);
        await expect(burbuja(page, emisor)).toBeVisible();
        await dentro(page, burbuja(page, emisor));
        await captura(page, `${tamano.width}-${nombre}-abajo`);
        await fila.scrollIntoViewIfNeeded();
      }
      await recibir(page, emisor, 2);
      await expect(burbuja(page, emisor)).toBeVisible();
      const mio = nombre === 'tablero' ? 'tarde' : 'j0';
      await expect(burbuja(page, mio)).toHaveCount(1);
      await dentro(page, burbuja(page, mio));
      const globo = await dentro(page, burbuja(page, emisor));
      const suyo = await caja(fila);
      expect(seCruzan(globo, { x: suyo.x, y: suyo.y - 12, width: suyo.width + 20, height: suyo.height + 24 })).toBe(true);
      // Ni la de al lado ni el botón de expulsar quedan tapados.
      if (nombre === 'espera') {
        expect(seCruzan(globo, await caja(burbuja(page, mio)))).toBe(false);
        expect(seCruzan(globo, await caja(page.getByRole('button', { name: 'Expulsar a Ana' })))).toBe(false);
      }
      await page.waitForTimeout(700);
      await captura(page, `${tamano.width}-${nombre}`);
    });
  }
}

test('sin popovers (iOS 16) no hay panel de emotes y un ataque con Burbuja no rompe la pantalla', async ({ page }) => {
  await page.addInitScript(() => {
    delete (HTMLElement.prototype as { popover?: unknown }).popover;
    const buscar = document.querySelectorAll.bind(document);
    document.querySelectorAll = ((selector: string) => {
      if (selector.includes(':popover-open')) throw new SyntaxError(selector);
      return buscar(selector);
    }) as typeof document.querySelectorAll;
  });
  for (const viewport of [TAMANOS[0]!, TAMANOS[2]!]) {
    await page.setViewportSize(viewport);
    await page.goto('tests/bichos/banco.html?jugadores=3&aire=j1>0:23&mano=90,10,60');
    await expect(page.getByRole('button', { name: '¡Burbuja!' })).toBeVisible();
    await expect(boton(page)).toHaveCount(0);
    await expect(panel(page)).toHaveCount(0);
  }
});
