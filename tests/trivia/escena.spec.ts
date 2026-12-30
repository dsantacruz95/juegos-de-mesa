// La ruleta en 3D y la dibujada: paran donde dice quien dirige, a la misma hora en todas las pantallas.
import { expect, test as base, type Page } from '@playwright/test';
import type { EscenaRuleta } from '../../src/juegos/trivia/escena/escena';
import { anguloEn, casillaEn, finDe, RUEDA_MS } from '../../src/juegos/trivia/escena/giro';
import { RULETA } from '../../src/juegos/trivia/motor/constantes';
import type { Api } from './escena';

type Ventana = typeof window & { api: Api; contextos: WebGL2RenderingContext[] };
type ConEscena = HTMLElement & { escena: EscenaRuleta };
type Medidas = ReturnType<EscenaRuleta['medidas']>;

/** `ritmo`: los ms que dice haber tardado cada cuadro. Sin tarjeta gráfica, el equipo real no decide la prueba. */
const test = base.extend<{ ritmo: number }>({ ritmo: [16, { option: true }] });

const RUEDA = '#hueco > div';
const medidas = (page: Page): Promise<Medidas> => page.locator(RUEDA).evaluate((e) => (e as ConEscena).escena.medidas());
const cuadros = async (page: Page) => (await medidas(page)).cuadros;
const girar = (page: Page, casilla: number, semilla: number, hace = 0) =>
  page.evaluate(([c, s, h]) => (window as unknown as Ventana).api.girar(c!, s!, (window as unknown as Ventana).api.hora() - h!), [casilla, semilla, hace]);
const poner = (page: Page, cambio: Parameters<Api['poner']>[0]) => page.evaluate((c) => (window as unknown as Ventana).api.poner(c), cambio);
const paro = (page: Page, casilla: number) => expect(page.locator(RUEDA)).toHaveAttribute('data-paro', RULETA[casilla]!, { timeout: 15_000 });
/** El ángulo de la dibujada, en radianes. */
const dibujada = (page: Page) => page.locator(`${RUEDA} svg > g[transform]`).evaluate((g) => (-Number(g.getAttribute('transform')!.match(/rotate\((.*)\)/)![1]) * Math.PI) / 180);

async function quieta(page: Page): Promise<void> {
  await expect(async () => {
    const antes = await cuadros(page);
    await page.waitForTimeout(400);
    expect(await cuadros(page)).toBe(antes);
  }).toPass({ timeout: 20_000 });
}

const errores: string[] = [];
test.beforeEach(async ({ page, context, ritmo }) => {
  errores.length = 0;
  await context.addInitScript((paso) => {
    const original = window.requestAnimationFrame.bind(window);
    let real = 0;
    let marca = 1_000;
    window.requestAnimationFrame = (listo) =>
      original((ahora) => {
        if (ahora !== real) marca += paso;
        real = ahora;
        listo(marca);
      });
  }, ritmo);
  // Con 4 núcleos un equipo táctil arranca en calidad baja: aquí lo decide cada prueba.
  await page.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 8 }));
  await page.addInitScript(() => {
    const ventana = window as unknown as Ventana;
    ventana.contextos = [];
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      const contexto = (original as (...x: unknown[]) => unknown).apply(this, a) as WebGL2RenderingContext;
      if (a[0] === 'webgl2' && contexto && !ventana.contextos.includes(contexto)) ventana.contextos.push(contexto);
      return contexto;
    } as typeof original;
  });
});
test.afterEach(() => expect(errores).toEqual([]));

async function abrir(page: Page, consulta = '', en3D = true) {
  page.on('pageerror', (e) => errores.push(e.message));
  if (en3D) page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await page.goto(`tests/trivia/escena.html?${consulta}`);
  if (en3D) await expect(page.locator(RUEDA)).toHaveAttribute('data-lista', 'true', { timeout: 40_000 });
  else await expect(page.locator(`${RUEDA} svg > g[transform]`)).toBeVisible();
}

for (const [modo, consulta] of [
  ['3D', ''],
  ['dibujada', 'sinwebgl'],
] as const) {
  test(`${modo}: para en cada una de las ocho casillas`, async ({ page }) => {
    test.setTimeout(120_000);
    await abrir(page, consulta, modo === '3D');
    for (let casilla = 0; casilla < RULETA.length; casilla++) {
      // Quien llega casi al final ve lo mismo que los demás.
      await girar(page, casilla, 100 + casilla, RUEDA_MS - 300);
      await paro(page, casilla);
      if (modo === 'dibujada') {
        expect(casillaEn(await dibujada(page))).toBe(casilla);
        continue;
      }
      await expect.poll(async () => (await medidas(page)).angulo).toBeCloseTo(finDe({ casilla, semilla: 100 + casilla }), 6);
      expect(casillaEn((await medidas(page)).angulo)).toBe(casilla);
    }
  });
}

test('dos pantallas van a la par, y entrar a medio giro no la hace empezar de nuevo', async ({ page, context }) => {
  const otra = await context.newPage();
  await abrir(page);
  await abrir(otra, 'ancho=700&alto=300');
  const giro = { casilla: 5, semilla: 733 };
  const inicio = await page.evaluate(() => (window as unknown as Ventana).api.hora());
  const empezar = (p: Page) => p.evaluate(([c, s, i]) => (window as unknown as Ventana).api.girar(c!, s!, i), [giro.casilla, giro.semilla, inicio]);
  await empezar(page);
  await page.waitForTimeout(1_200);
  await empezar(otra);
  await otra.bringToFront();
  // Cada una, contra lo que le toca a esa hora: con un cuadro de atraso como mucho.
  for (const p of [otra, page]) {
    await p.bringToFront();
    await p.waitForTimeout(300);
    const { angulo, t } = await p.locator(RUEDA).evaluate((e, i) => ({ angulo: (e as ConEscena).escena.medidas().angulo, t: (window as unknown as Ventana).api.hora() - i }), inicio);
    expect(angulo).toBeLessThanOrEqual(anguloEn(giro, t - 400));
    expect(angulo).toBeGreaterThanOrEqual(anguloEn(giro, t + 60) - 1e-6);
  }
  for (const p of [page, otra]) {
    await p.bringToFront();
    await paro(p, giro.casilla);
    await expect.poll(async () => casillaEn((await medidas(p)).angulo)).toBe(giro.casilla);
  }
});

test('con movimiento reducido no rueda: aparece en su casilla a la misma hora', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page);
  await poner(page, { invita: true });
  await quieta(page);
  const antes = await cuadros(page);
  const reposo = (await medidas(page)).angulo;
  await girar(page, 0, 7);
  await page.waitForTimeout(1_000);
  expect((await medidas(page)).angulo).toBe(reposo);
  await expect(page.locator(RUEDA)).not.toHaveAttribute('data-paro', /./);
  await paro(page, 0);
  await expect.poll(async () => casillaEn((await medidas(page)).angulo)).toBe(0);
  await quieta(page);
  expect((await cuadros(page)) - antes).toBeLessThan(8);
});

test('solo dibuja si hace falta: en reposo, oculta y al terminar se detiene', async ({ page }) => {
  await abrir(page);
  await quieta(page);
  await poner(page, { invita: true });
  const antes = await cuadros(page);
  await expect.poll(() => cuadros(page)).toBeGreaterThan(antes + 5);
  await poner(page, { oculta: true });
  await quieta(page);
  await girar(page, 3, 11);
  await quieta(page);
  await poner(page, { oculta: false });
  await paro(page, 3);
  await quieta(page);
});

test('cabe entera en huecos angostos, bajos y grandes', async ({ page }) => {
  for (const [ancho, alto] of [
    [296, 190],
    [390, 420],
    [360, 240],
    [1100, 820],
    [240, 500],
  ]) {
    await page.setViewportSize({ width: 1200, height: 900 });
    await abrir(page, `ancho=${ancho}&alto=${alto}`);
    const { x0, y0, x1, y1 } = (await medidas(page)).caja;
    const donde = `${ancho}×${alto}: ${[x0, y0, x1, y1].map((n) => n.toFixed(3))}`;
    for (const n of [x0, y0, 1 - x1, 1 - y1]) expect(n, donde).toBeGreaterThanOrEqual(0);
    // Y lo aprovecha: al menos por un lado.
    expect(Math.max(x1 - x0, y1 - y0), donde).toBeGreaterThan(0.86);
  }
});

test('si se pierde la tarjeta gráfica sigue la dibujada, en el mismo giro', async ({ page }) => {
  await abrir(page);
  await girar(page, 6, 21);
  await page.waitForTimeout(500);
  await page.locator(`${RUEDA} canvas`).evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext());
  await expect(page.locator(RUEDA)).not.toHaveAttribute('data-lista', 'true');
  await paro(page, 6);
  await expect.poll(async () => casillaEn(await dibujada(page))).toBe(6);
});

test.describe('cuadros de 40 ms', () => {
  test.use({ ritmo: 40 });
  test('baja la calidad y sigue en 3D', async ({ page }) => {
    await abrir(page);
    await poner(page, { invita: true });
    await expect.poll(async () => (await medidas(page)).calidad, { timeout: 60_000 }).toBe('baja');
    await expect(page.locator(RUEDA)).toHaveAttribute('data-lista', 'true');
  });
});

test.describe('cuadros de 120 ms', () => {
  test.use({ ritmo: 120 });
  test('se rinde, y la dibujada para en la misma casilla', async ({ page }) => {
    await abrir(page);
    await girar(page, 4, 9);
    await expect(page.locator(RUEDA)).not.toHaveAttribute('data-lista', 'true', { timeout: 20_000 });
    await expect(page.locator('canvas')).toHaveCount(0);
    await paro(page, 4);
    await expect.poll(async () => casillaEn(await dibujada(page))).toBe(4);
  });
});

test('montarla y desmontarla no deja contextos vivos', async ({ page }) => {
  await abrir(page);
  for (let i = 0; i < 12; i++) {
    await poner(page, { montada: false });
    await poner(page, { montada: true });
    await expect(page.locator(RUEDA)).toHaveAttribute('data-lista', 'true', { timeout: 20_000 });
  }
  const vivos = await page.evaluate(() => (window as unknown as Ventana).contextos.filter((c) => !c.isContextLost()).length);
  expect(vivos).toBe(1);
});

/** `FRENO=4` hace de celular modesto en una PC rápida. */
test('en un equipo modesto empieza en calidad baja y el giro no se atasca', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 4 });
    const original = window.matchMedia.bind(window);
    window.matchMedia = (q) => (q === '(pointer: coarse)' ? ({ ...original(q), matches: true } as MediaQueryList) : original(q));
  });
  const freno = Number(process.env.FRENO ?? 1);
  const cdp = await page.context().newCDPSession(page);
  await abrir(page);
  expect((await medidas(page)).calidad).toBe('baja');
  if (freno > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: freno });
  const tiempos = page.evaluate(
    (ms) =>
      new Promise<number[]>((listo) => {
        const van: number[] = [];
        let antes = performance.now();
        const fin = antes + ms;
        requestAnimationFrame(function mide() {
          const t = performance.now();
          van.push(t - antes);
          antes = t;
          t < fin ? requestAnimationFrame(mide) : listo(van);
        });
      }),
    RUEDA_MS,
  );
  const antes = await cuadros(page);
  await girar(page, 2, 5);
  const orden = (await tiempos).slice(2).sort((a, b) => a - b);
  await paro(page, 2);
  const dibujados = (await cuadros(page)) - antes;
  console.log(`freno ${freno}: ${dibujados} cuadros dibujados; mediana ${orden[orden.length >> 1]!.toFixed(1)} ms, 95 % ${orden[Math.floor(orden.length * 0.95)]!.toFixed(1)} ms`);
  expect(dibujados).toBeGreaterThan(20);
});
