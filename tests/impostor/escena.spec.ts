// La escena 3D (CI22, CI23): la única que enciende WebGL. Se prueba el build, así que no hay acceso a
// la escena: se cuentan sus llamadas a la tarjeta gráfica.
import type { BrowserContext, Page } from '@playwright/test';
import { boton, expect, lista, secreto, sembrar, test, unaRonda, unosAjustes, verCarta } from './apoyo';

test.use({ webgl: true });
// Sin tarjeta gráfica, cada cuadro tarda más de un tercio de segundo.
test.describe.configure({ timeout: 180_000 });
const AMPLIO = { timeout: 60_000 };

/**
 * La marca de tiempo de cada cuadro la pone la prueba: `paso` ms por cuadro. Así el equipo parece
 * rápido (o inservible) sea cual sea la máquina donde corra.
 */
function marcar() {
  const nativo = window.requestAnimationFrame.bind(window);
  let ultima = 0;
  let marca = 0;
  window.requestAnimationFrame = (aviso) =>
    nativo((real) => {
      if (real !== ultima) {
        ultima = real;
        marca += (window as any).paso ?? 16;
      }
      aviso(marca);
    });
}

/** `dibujos` cuenta llamadas de dibujo; `vivos`, lo que sigue ocupando memoria en la tarjeta. */
function contar() {
  const cuenta = ((window as any).gl = { dibujos: 0, vivos: { Buffer: 0, Texture: 0, Program: 0 } });
  const gl = WebGL2RenderingContext.prototype as any;
  for (const nombre of ['drawElements', 'drawArrays']) {
    const original = gl[nombre];
    gl[nombre] = function (...a: unknown[]) {
      cuenta.dibujos++;
      return original.apply(this, a);
    };
  }
  for (const cosa of ['Buffer', 'Texture', 'Program'] as const) {
    for (const [verbo, suma] of [['create', 1], ['delete', -1]] as const) {
      const original = gl[verbo + cosa];
      gl[verbo + cosa] = function (...a: unknown[]) {
        cuenta.vivos[cosa] += suma;
        return original.apply(this, a);
      };
    }
  }
}

const gl = (page: Page) => page.evaluate(() => (window as any).gl as { dibujos: number; vivos: Record<string, number> });
const cuadros = (page: Page, n = 6) =>
  page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame);
  }, n);
/** No se dibuja nada más aunque pasen varios cuadros. */
async function quieta(page: Page) {
  await expect
    .poll(async () => {
      const antes = (await gl(page)).dibujos;
      await cuadros(page);
      return (await gl(page)).dibujos - antes;
    }, AMPLIO)
    .toBe(0);
}
const en3D = (page: Page) => expect(page.locator('[data-escena="3d"]')).toBeAttached(AMPLIO);

/** Los núcleos los pone la prueba: con 4 o menos, como los de GitHub, un equipo táctil arranca en calidad baja. */
const potente = (context: BrowserContext) =>
  context.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 }));

/** Un equipo modesto arranca en calidad baja, sin movimiento de reposo. */
const modesto = (context: BrowserContext) =>
  context.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? original('all') : original(q));
  });

test.beforeEach(async ({ context }) => {
  await context.addInitScript(marcar);
  await context.addInitScript(contar);
});

/** Sigue dibujando sola: el balanceo de reposo de la calidad alta. */
async function andando(page: Page) {
  await expect
    .poll(async () => {
      const antes = (await gl(page)).dibujos;
      await cuadros(page);
      return (await gl(page)).dibujos - antes;
    }, AMPLIO)
    .toBeGreaterThan(0);
}

const ocultar = (page: Page, oculta: boolean) =>
  page.evaluate((si) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
    document.dispatchEvent(new Event('visibilitychange'));
  }, oculta);

test('en calidad alta se mueve sola; oculta o con movimiento reducido se detiene (CI23)', async ({ page, context }) => {
  await potente(context);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await sembrar(page, unaRonda());
  await en3D(page);
  await andando(page);
  await ocultar(page, true);
  await quieta(page);
  await ocultar(page, false);
  await andando(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await quieta(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await andando(page);
});

test('si ni la calidad baja alcanza, queda el naipe 2D', async ({ page, context }) => {
  await potente(context);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await sembrar(page, unaRonda());
  await en3D(page);
  await andando(page);
  await page.evaluate(() => ((window as any).paso = 200));
  // En calidad baja solo dibuja cuando algo se mueve: se ve la carta unas veces, como al jugar.
  const carta = await lista(page);
  await carta.focus();
  await expect
    .poll(async () => {
      await page.keyboard.down('Space');
      await cuadros(page);
      await page.keyboard.up('Space');
      await cuadros(page);
      return page.locator('[data-escena="2d"]').count();
    }, AMPLIO)
    .toBe(1);
  await expect(page.locator('[data-escena="2d"]')).toBeAttached(AMPLIO);
  await expect(page.locator('[data-escena] canvas')).toHaveCount(0);
  await expect(page.locator('[data-naipe]')).toBeVisible();
});

test('al soltar, el naipe de CSS tapa en el acto, sin esperar un cuadro 3D', async ({ page, context }) => {
  await modesto(context);
  await sembrar(page, unaRonda());
  await en3D(page);
  await quieta(page);
  const carta = await lista(page);
  await carta.focus();
  await page.keyboard.down('Space');
  await expect(secreto(page)).toBeVisible(AMPLIO);
  await expect(page.locator('[data-naipe]')).toBeHidden();
  // En la misma tarea del evento: sin texto, con la cubierta puesta y sin haber dibujado nada.
  const alSoltar = await page.evaluate(() => {
    const antes = (window as any).gl.dibujos;
    window.dispatchEvent(new Event('blur'));
    return {
      texto: document.querySelector('[data-secreto]') !== null,
      cubierta: getComputedStyle(document.querySelector('[data-naipe]')!).visibility,
      dibujos: (window as any).gl.dibujos - antes,
    };
  });
  expect(alSoltar).toEqual({ texto: false, cubierta: 'visible', dibujos: 0 });
  await page.keyboard.up('Space');
  // Cuando la escena ya dibujó la carta cerrada, se quita.
  await expect(page.locator('[data-naipe]')).toBeHidden(AMPLIO);
});

test('aparece y el texto cae sobre la carta', async ({ page, context }) => {
  await modesto(context);
  await sembrar(page, unaRonda());
  await en3D(page);
  const lienzo = page.locator('[data-escena] canvas');
  await expect(lienzo).toHaveCount(1);
  await expect(page.locator('[data-escena]')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('[data-naipe]')).toBeHidden();
  await quieta(page);

  const carta = await lista(page);
  await carta.focus();
  await page.keyboard.down('Space');
  await expect(secreto(page)).toBeVisible(AMPLIO);
  // La capa del texto, ya girada por la escena, coincide con la caja de la carta.
  await expect
    .poll(async () => {
      const caja = (await page.locator('[data-carta]').boundingBox())!;
      const capa = (await secreto(page).locator('..').boundingBox())!;
      return Math.max(...(['x', 'y', 'width', 'height'] as const).map((l) => Math.abs(caja[l] - capa[l])));
    }, AMPLIO)
    .toBeLessThanOrEqual(2);
  await page.keyboard.up('Space');
  await expect(secreto(page)).toHaveCount(0);
});

test('si se pierde el contexto queda el naipe 2D y la ronda sigue (CI22)', async ({ page, context }) => {
  await modesto(context);
  await page.clock.install();
  await sembrar(page, unaRonda());
  await en3D(page);
  await page.locator('[data-escena] canvas').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator('[data-escena="2d"]')).toBeAttached(AMPLIO);
  await expect(page.locator('[data-escena] canvas')).toHaveCount(0);
  await expect(page.locator('[data-naipe]')).toBeVisible();
  expect(await verCarta(page)).toContain('sombrero');
  await expect(boton(page, 'Soy Beto')).toBeVisible();
});

test('una sola escena para todas las rondas, sin crecer, y se suelta al salir', async ({ page, context }) => {
  await modesto(context);
  await sembrar(page, unaRonda({ fase: 'debate' }), unosAjustes({ sinMantener: true }));
  await en3D(page);
  await page.locator('[data-escena] canvas').evaluate((c) => ((c as any).primero = true));
  const medidas: Record<string, number>[] = [];
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    if (vuelta > 0) {
      await boton(page, 'Opciones').click();
      await boton(page, 'Anular ronda').click();
      await boton(page, 'Sí').click();
    } else {
      await boton(page, 'Revelar').click();
      await boton(page, 'Sí').click();
      await boton(page, 'Otra ronda').click();
    }
    await expect(boton(page, 'Mostrar')).toBeVisible();
    await quieta(page);
    medidas.push((await gl(page)).vivos);
  }
  expect(medidas[1]).toEqual(medidas[0]);
  expect(medidas[2]).toEqual(medidas[0]);
  expect(await page.locator('[data-escena] canvas').evaluate((c) => (c as any).primero)).toBe(true);

  await boton(page, 'Opciones').click();
  await boton(page, 'Salir').click();
  await boton(page, 'Sí').click();
  await expect(page.locator('canvas')).toHaveCount(0);
  const final = (await gl(page)).vivos;
  expect(final.Texture).toBeLessThan(medidas[0]!.Texture!);
  expect(final.Program).toBe(0);
});
