// Lanzar objetos, en el banco: a quién, qué viaja por la red, qué se ve, el silencio y el ritmo.
import { expect, test, type Page } from '@playwright/test';

const enviados = (page: Page) => page.evaluate(() => window.api.enviados);
const oir = (page: Page, de: string, n: number) => page.evaluate(([a, b]) => window.api.oir(a as string, b as number), [de, n]);
/** Las casas se reparten 0, 2, 1 y 3: Ana es la 0, Beto la 2. */
const placa = (page: Page, color: number) => page.locator(`[data-placa="${color}"]`);

async function abrir(page: Page, ancho = 390, alto = 780) {
  await page.setViewportSize({ width: ancho, height: alto });
  await page.goto('tests/ludo/banco.html?sinwebgl');
  await expect(page.locator('[data-escena="2d"]')).toBeVisible({ timeout: 40_000 });
}

test('se elige a quién tocando su placa; en 2D se sacude y sale la burbuja', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Lanzarle algo a Beto' }).click();
  const panel = page.getByRole('dialog', { name: 'Lanzar algo' });
  await expect(panel.getByRole('group', { name: '¿A quién?' }).getByRole('button', { name: /Beto/ })).toHaveAttribute('aria-pressed', 'true');
  for (const boton of await panel.getByRole('button').all()) {
    const caja = (await boton.boundingBox())!;
    expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
  }
  await panel.getByRole('button', { name: 'Tomate para Beto' }).click();
  await expect(panel).toBeHidden();
  expect(await enviados(page)).toEqual([['emote', 40 + 1 * 4 + 2]]);
  await expect(placa(page, 2)).toHaveAttribute('data-golpeada', 'true');
  await expect(page.locator('[data-golpe="1"]')).toBeVisible();
  // Se quita sola.
  await expect(page.locator('[data-golpe]')).toHaveCount(0, { timeout: 5_000 });
});

test('lo que llega mal no hace nada', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => window.api.caso({ n: 2 }));
  // A uno mismo, a una casa vacía, un número desconocido y de alguien que no juega.
  await oir(page, 'j1', 40 + 2);
  await oir(page, 'j0', 40 + 1);
  await oir(page, 'j0', 61);
  await oir(page, 'nadie', 40);
  await page.waitForTimeout(300);
  await expect(page.locator('[data-golpe], [data-golpeada]')).toHaveCount(0);
  await oir(page, 'j1', 40);
  await expect(placa(page, 0)).toHaveAttribute('data-golpeada', 'true');
});

test('con los emotes silenciados ni se lanza ni se recibe, y se explica', async ({ page }) => {
  await abrir(page);
  await page.getByRole('button', { name: 'Emotes' }).click();
  await page.getByRole('button', { name: 'Silenciar emotes' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^Lanzarle algo/ })).toHaveCount(0);
  await oir(page, 'j1', 40);
  await page.waitForTimeout(300);
  await expect(page.locator('[data-golpe], [data-golpeada]')).toHaveCount(0);
  await page.getByRole('button', { name: /Lanzar algo/ }).click();
  const panel = page.getByRole('dialog', { name: 'Lanzar algo' });
  await expect(panel).toContainText('silenciados');
  await panel.getByRole('button', { name: 'Activar emotes' }).click();
  await expect(panel.getByRole('button', { name: /^Chancla/ })).toBeVisible();
});

test('tres seguidos y hay que esperar; la tele no lanza', async ({ page }) => {
  await abrir(page, 1366, 768);
  const lanzar = page.getByRole('button', { name: 'Lanzar algo' });
  const chancla = page.getByRole('dialog', { name: 'Lanzar algo' }).getByRole('button', { name: /^Chancla/ });
  for (let i = 0; i < 3; i++) {
    await lanzar.click();
    await chancla.click();
  }
  await lanzar.click();
  await expect(chancla).toHaveAttribute('aria-disabled', 'true');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.api.caso({ n: 4, yo: 'tele' }));
  await expect(page.getByRole('button', { name: /Lanzar/ })).toHaveCount(0);
});
