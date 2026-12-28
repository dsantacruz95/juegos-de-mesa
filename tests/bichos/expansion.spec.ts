// La expansión en el banco de pantalla: la carta en el aire, los pasos, seis órganos y los turnos perdidos.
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
const captura = (page: Page, nombre: string) => page.screenshot({ path: `${CAPTURAS}/expansion-${nombre}.png` });

const TAMANOS = [
  { width: 320, height: 568 },
  { width: 360, height: 640 },
  { width: 390, height: 780 },
  { width: 740, height: 360 },
  { width: 1366, height: 768 },
];

// j1 le lanza un bicho rojo a mi órgano rojo; la carta 90 es una Burbuja.
const ATACADO = 'turno=j1&aire=j1>0:23&mano=90,16,60';

const abrir = (page: Page, params: string) => page.goto(`tests/bichos/banco.html?${params}`);
const ventana = (page: Page) => page.getByRole('group', { name: 'Carta en camino' });
const burbuja = (page: Page) => page.getByRole('button', { name: '¡Burbuja!' });
const mano = (page: Page) => page.getByRole('list', { name: 'Tu mano' });
const enviados = (page: Page) => page.evaluate(() => banco.enviados.map((a) => a.tipo));
const caja = async (donde: Locator) => (await donde.boundingBox())!;

type Caja = Awaited<ReturnType<typeof caja>>;
const seCruzan = (a: Caja, b: Caja) =>
  a.x < b.x + b.width - 0.5 && b.x < a.x + a.width - 0.5 && a.y < b.y + b.height - 0.5 && b.y < a.y + a.height - 0.5;

/** Entero en pantalla y sin nada encima en su centro. */
async function aMano(page: Page, donde: Locator) {
  const c = await caja(donde);
  const { width, height } = page.viewportSize()!;
  expect(c.x).toBeGreaterThanOrEqual(0);
  expect(c.y).toBeGreaterThanOrEqual(0);
  expect(c.x + c.width).toBeLessThanOrEqual(width + 0.5);
  expect(c.y + c.height).toBeLessThanOrEqual(height + 0.5);
  expect(
    await donde.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }),
  ).toBe(true);
}

const sinDesbordar = async (page: Page) =>
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth - innerWidth,
      document.documentElement.scrollHeight - innerHeight,
    ]),
  ).toEqual([0, 0]);

const letrasAnchas = (page: Page) =>
  page.addStyleTag({ content: '* { font-family: Verdana, sans-serif !important; letter-spacing: 0.045em }' });

for (const tamano of TAMANOS) {
  const medida = `${tamano.width}x${tamano.height}`;

  for (const jugadores of [2, 6]) {
    test(`expansion ${medida}-${jugadores}: la ventana con Burbuja no tapa la mano`, async ({ page }) => {
      await page.setViewportSize(tamano);
      await abrir(page, `jugadores=${jugadores}&${ATACADO}`);
      await letrasAnchas(page);
      await expect(ventana(page)).toContainText('Ana');
      await page.waitForTimeout(700);
      await captura(page, `ventana-${medida}-${jugadores}`);
      await aMano(page, burbuja(page));
      const carta = page.locator('[data-ancla="aire"]');
      await expect(carta).toHaveCount(1);
      expect(seCruzan(await caja(ventana(page)), await caja(mano(page)))).toBe(false);
      expect(seCruzan(await caja(carta), await caja(burbuja(page)))).toBe(false);
      await sinDesbordar(page);
      await burbuja(page).click();
      expect(await enviados(page)).toEqual(['frenar']);
    });
  }

  test(`expansion ${medida}: redirigir, Cafecito y ver las cartas`, async ({ page }) => {
    await page.setViewportSize(tamano);
    for (const paso of ['redirige', 'extra', 'trueque']) {
      await abrir(page, `jugadores=6&paso=${paso}`);
      await letrasAnchas(page);
      await expect(page.locator(`[data-paso="${paso}"]`)).toBeVisible();
      await page.waitForTimeout(300);
      await captura(page, `paso-${paso}-${medida}`);
      await sinDesbordar(page);
      const terminar = page.getByRole('button', { name: 'Terminar', exact: true });
      await expect(page.getByRole('button', { name: /^Descartar/ })).toHaveCount(0);
      if (paso === 'redirige') {
        await expect(terminar).toHaveCount(0);
        await expect(page.getByRole('button', { name: 'Cancelar' })).toHaveCount(0);
        await page.keyboard.press('Escape');
        await expect(page.locator('[data-confirmar]')).toBeVisible();
      } else {
        await aMano(page, terminar);
        await terminar.click();
        expect(await enviados(page)).toEqual(['terminar']);
      }
    }
  });

  test(`expansion ${medida}: seis órganos y un turno perdido, con letras anchas`, async ({ page }) => {
    await page.setViewportSize(tamano);
    for (const jugadores of [2, 6]) {
      await abrir(page, `jugadores=${jugadores}&expansion&seis=j0&saltado=j1`);
      await letrasAnchas(page);
      await expect(page.locator('[data-saltado="j1"]')).toHaveCount(1);
      await captura(page, `seis-${medida}-${jugadores}`);
      await sinDesbordar(page);
      const marco = page.locator('[data-ancla="cuerpo:j0"]');
      const limite = await caja(marco);
      const organos = await marco.locator('li').all();
      expect(organos).toHaveLength(6);
      for (const c of await Promise.all(organos.map(caja))) {
        expect(c.x).toBeGreaterThanOrEqual(limite.x - 1);
        expect(c.x + c.width).toBeLessThanOrEqual(limite.x + limite.width + 1);
        expect(c.y + c.height).toBeLessThanOrEqual(limite.y + limite.height + 1);
      }
    }
  });
}

test('expansion: sin Burbuja, la pantalla del atacado es la de cualquiera', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const retrato = async (contra: number) => {
    await abrir(page, `turno=j1&aire=j1>${contra}:23`);
    await expect(ventana(page)).toBeVisible();
    await page.waitForTimeout(400);
    return {
      botones: await page
        .getByRole('button')
        .evaluateAll((b) => b.map((x) => `${x.textContent}|${(x as HTMLButtonElement).disabled}|${x.className}`)),
      ventana: await caja(ventana(page)),
      mano: await mano(page).evaluate((el) => el.outerHTML),
    };
  };
  // El órgano 0 es mío; el 2 es de otra persona.
  const atacado = await retrato(0);
  await expect(burbuja(page)).toHaveCount(0);
  expect(atacado).toEqual(await retrato(2));
});

test('expansion: un toque recién aparecido no cuenta y el doble toque manda una sola', async ({ page }) => {
  await page.addInitScript(() => {
    const mirar = new MutationObserver(() => {
      const boton = document.querySelector<HTMLButtonElement>('[data-frenar]');
      if (!boton) return;
      mirar.disconnect();
      // Un equipo lento tarda en pintarlo más de lo que dura la espera.
      for (const fin = performance.now() + 400; performance.now() < fin; );
      boton.click();
    });
    mirar.observe(document, { childList: true, subtree: true });
  });
  await abrir(page, ATACADO);
  await expect(burbuja(page)).toBeEnabled();
  await page.waitForTimeout(300);
  expect(await enviados(page)).toEqual([]);
  await burbuja(page).dblclick();
  expect(await enviados(page)).toEqual(['frenar']);
});

test('expansion: con teclado el foco llega al botón', async ({ page }) => {
  await abrir(page, ATACADO);
  await expect(burbuja(page)).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await enviados(page)).toEqual(['frenar']);
});

test('expansion: lo abierto se cierra cuando puedo frenar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page, 'turno=j1&expansion&mano=90,16,60');
  await page.getByRole('button', { name: /^Menú/ }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(1);
  await page.evaluate(() => banco.hacer({ tipo: 'jugar', jugadorId: 'j1', turnoId: 100, carta: 22 as never, objetivo: { organo: 0 as never } }));
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await aMano(page, burbuja(page));
});

test('expansion: la ventana de mi propia carta no vuelve a anunciar mi turno', async ({ page }) => {
  await abrir(page, 'expansion&mano=23,16,60');
  await page.evaluate(() => banco.hacer({ tipo: 'jugar', jugadorId: 'j0', turnoId: 100, carta: 23 as never, objetivo: { organo: 2 as never } }));
  await expect(ventana(page)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: 'Es tu turno' })).toHaveCount(0);
});

test('expansion: con movimiento reducido la carta se queda quieta en su sitio', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  await abrir(page, ATACADO);
  const carta = page.locator('[data-ancla="aire"]');
  await page.waitForTimeout(100);
  const antes = await caja(carta);
  await page.waitForTimeout(300);
  expect(await caja(carta)).toEqual(antes);
  await aMano(page, burbuja(page));
});

test('expansion: la sala de espera dice la versión', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await abrir(page, 'espera&expansion');
  await expect(page.getByText('Versión: Expansión.', { exact: false })).toBeVisible();
  await captura(page, 'espera');
});

for (const tamano of [TAMANOS[1]!, TAMANOS[4]!]) {
  test(`expansion: el tablero ve la carta en camino, sin botón, a ${tamano.width}`, async ({ page }) => {
    await page.setViewportSize(tamano);
    await abrir(page, 'vista=tablero&turno=j1&aire=j1>0:23');
    await letrasAnchas(page);
    await expect(ventana(page)).toBeVisible();
    await expect(burbuja(page)).toHaveCount(0);
    await expect(page.locator('[data-ancla="aire"]')).toHaveCount(1);
    await page.waitForTimeout(700);
    await captura(page, `tablero-${tamano.width}`);
  });
}

test('expansion: al crear la sala, Básica viene marcada y cada versión se explica', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await abrir(page, 'crear');
  await letrasAnchas(page);
  const version = page.getByRole('group', { name: 'Versión' });
  await expect(version.getByRole('radio', { name: 'Básica' })).toBeChecked();
  const expansion = version.getByRole('radio', { name: 'Expansión' });
  await expect(expansion).toHaveAccessibleDescription(/Burbuja/);
  await version.getByRole('radio', { name: 'Básica' }).focus();
  await page.keyboard.press('ArrowDown');
  await expect(expansion).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Incluir a Viti' })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await version.scrollIntoViewIfNeeded();
  await captura(page, 'crear');
});
