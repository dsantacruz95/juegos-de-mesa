// La siesta de Viti: se ve y cabe en cada pantalla, no tapa nada, termina a su hora y no deja temporizadores.
import { expect, test, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare const banco: Banco;
declare global {
  interface Window {
    /** Temporizadores de la siesta que siguen vivos. */
    ronquidos: Set<number>;
  }
}

const CAPTURAS = process.env.CAPTURAS ?? 'node_modules/.cache/bichos-capturas';
const captura = (page: Page, nombre: string) => page.screenshot({ path: `${CAPTURAS}/siesta-${nombre}.png` });
const errores: string[] = [];

test.beforeEach(async ({ page }) => {
  errores.length = 0;
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await page.addInitScript(() => {
    window.ronquidos = new Set();
    const [poner, quitar] = [window.setInterval.bind(window), window.clearInterval.bind(window)];
    window.setInterval = ((f: TimerHandler, ms?: number) => {
      const id = poner(f, ms);
      if (ms === 9000) window.ronquidos.add(id);
      return id;
    }) as typeof window.setInterval;
    window.clearInterval = (id) => {
      window.ronquidos.delete(id as number);
      quitar(id);
    };
  });
});
test.afterEach(() => expect(errores).toEqual([]));

/** Viti (68), un bicho (29), Mano larga (60) y un órgano (10). */
const abrir = async (page: Page, parametros: string) => {
  await page.goto(`tests/bichos/banco.html?${parametros}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};

/** Juega a Viti quien tiene el turno, curando el órgano que se diga. */
const jugarViti = (page: Page, organo?: number) =>
  page.evaluate((organo) => {
    const { turno } = banco.estado!.partida!;
    const mano = banco.estado!.privado.manos[turno!.jugadorId]! as number[];
    if (!mano.includes(68)) mano[0] = 68;
    banco.hacer({ tipo: 'jugar', jugadorId: turno!.jugadorId, turnoId: turno!.id, carta: 68, objetivo: organo === undefined ? undefined : { organo } } as never);
  }, organo);

/** Lo que se pisa con el aviso o con Viti: botones, textos y cartas que quedan debajo o encima. */
const tapados = (page: Page) =>
  page.evaluate(() => {
    const siesta = [...document.querySelectorAll('[data-siesta], [class*="_aviso_"]')];
    const otros = [...document.querySelectorAll('button, h1, h2, figcaption, li, [class*="_barra_"] p, ol li, [data-ancla="mazo"], [data-ancla="descarte"]')];
    const choques: string[] = [];
    for (const a of siesta) {
      const r = a.getBoundingClientRect();
      if (!r.width) choques.push('sin tamaño');
      if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) choques.push(`fuera de la pantalla: ${a.className}`);
      for (const b of otros) {
        if (b.contains(a) || a.contains(b) || !b.checkVisibility()) continue;
        const o = b.getBoundingClientRect();
        // Lo que se desplazó fuera de su caja no se ve: no cuenta.
        const caja = b.closest('[class*="_centro_"]')?.getBoundingClientRect();
        if (caja && (o.top >= caja.bottom || o.bottom <= caja.top)) continue;
        const ancho = Math.min(r.right, o.right) - Math.max(r.left, o.left);
        const alto = Math.min(r.bottom, o.bottom) - Math.max(r.top, o.top);
        if (ancho > 1 && alto > 1) choques.push(`${a.className} pisa ${b.tagName} ${b.textContent?.slice(0, 30)}`);
      }
    }
    return choques;
  });

const PANTALLAS = [
  [360, 640],
  [390, 780],
  [740, 360],
  [1366, 768],
] as const;

for (const [ancho, alto] of PANTALLAS) {
  for (const jugadores of [2, 6]) {
    test(`siesta a media tregua ${ancho}x${alto} con ${jugadores}`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      for (const vista of ['', ...(jugadores === 6 || ancho > 900 ? ['&vista=tablero'] : [])]) {
        await abrir(page, `jugadores=${jugadores}&mano=68,29,60&tregua=j1${vista}`);
        await expect(page.locator('[class*="_aviso_"]')).toContainText('Nadie puede atacar hasta el turno de Ana.');
        await expect(page.locator('[data-siesta]')).toBeVisible();
        await expect(page.locator('[data-noche]')).toBeAttached();
        // Quien entra a media tregua no ve la animación de inicio.
        await expect(page.locator('[data-vuelo]')).toHaveCount(0);
        if (!vista) await expect(page.locator('[class*="_dormida_"]')).toHaveCount(2);
        await page.waitForTimeout(800);
        await captura(page, `${ancho}x${alto}-${jugadores}${vista ? '-tablero' : ''}`);
        expect(await tapados(page)).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      }
    });
  }
}

test('siesta al jugarla: se duerme, cura, ronca y despierta a su hora', async ({ page }) => {
  test.setTimeout(55_000);
  for (const [ancho, alto, vista] of [
    [1366, 768, '&vista=tablero'],
    [1366, 768, ''],
    [360, 640, ''],
  ] as const) {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `jugadores=6&mano=68,29,60${vista}`);
    await expect(page.locator('[data-siesta]')).toHaveCount(0);
    expect(await page.evaluate(() => window.ronquidos.size)).toBe(0);
    // El estómago de Fito (5) está infectado.
    await jugarViti(page, 5);
    const vuelo = page.locator('[data-vuelo="viti"]');
    await expect(vuelo.locator('[data-pieza="bx-viti-bosteza"]')).toBeAttached();
    await expect(vuelo.locator('[data-pieza="puntitas"]')).toBeAttached();
    const nombre = `${ancho}${vista ? '-tablero' : ''}`;
    // Las animaciones se paran en un momento fijo para que la captura no dependa del reloj.
    // Se guardan: las que quedan pasadas de su final ya no salen en `getAnimations`.
    const guardadas = await page.evaluateHandle(() => document.getAnimations().filter((a) => a.effect!.getComputedTiming().iterations !== Infinity));
    for (const [momento, ms] of [['sonrie', 1550], ['bosteza', 2400], ['duerme', 3300]] as const) {
      await guardadas.evaluate((todas, ms) => todas.forEach((a) => (a.pause(), (a.currentTime = ms))), ms);
      await captura(page, `juego-${nombre}-${momento}`);
    }
    await guardadas.evaluate((todas) => todas.forEach((a) => a.finish()));
    await expect(vuelo).toHaveCount(0, { timeout: 6000 });
    await expect(page.locator('[data-siesta]')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.ronquidos.size)).toBeLessThanOrEqual(1);
    await captura(page, `juego-${nombre}-despues`);
    // Da la vuelta hasta que le toca otra vez a quien la jugó. El banco se pone al día al pintar: de uno en uno.
    let inicio = 0;
    for (let i = 0; i < 5; i++) {
      inicio = await page.evaluate(() => {
        const { turno } = banco.estado!.partida!;
        const mano = banco.estado!.privado.manos[turno!.jugadorId]! as number[];
        banco.hacer({ tipo: 'descartar', jugadorId: turno!.jugadorId, turnoId: turno!.id, cartas: [mano[0]] } as never);
        return performance.now();
      });
    }
    await expect(page.locator('[data-noche]')).toHaveCount(0);
    await expect(page.locator('[data-siesta]')).toHaveCount(0);
    const despertar = page.locator('[data-vuelo="despertar"]');
    await expect(despertar).toBeAttached();
    expect(await despertar.evaluate((el) => Math.max(...el.getAnimations({ subtree: true }).map((a) => Number(a.effect!.getComputedTiming().endTime))))).toBeLessThan(1000);
    await expect(despertar).toHaveCount(0, { timeout: 3000 });
    expect(await page.evaluate((t) => performance.now() - t, inicio)).toBeLessThan(3000);
    expect(await page.evaluate(() => window.ronquidos.size)).toBe(0);
  }
});

test('siesta sin movimiento: solo las luces y el texto', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  await abrir(page, 'jugadores=2&mano=68,29,60');
  await jugarViti(page, 5);
  await expect(page.locator('[class*="_aviso_"]')).toContainText('Nadie puede atacar hasta tu turno.');
  await expect(page.locator('[data-vuelo]')).toHaveCount(0);
  expect(await page.evaluate(() => document.querySelector('[data-siesta] svg')!.getAnimations().length)).toBe(0);
});
