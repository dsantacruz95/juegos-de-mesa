// La vida de la expansión: cada jugada se ve en su momento, no enseña cartas ajenas y no deja nada vivo.
import { expect, test, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare const banco: Banco;
declare global {
  interface Window {
    /** Temporizadores del tictac que siguen vivos. */
    tictacs: Set<number>;
  }
}

const CAPTURAS = process.env.CAPTURAS ?? 'node_modules/.cache/bichos-capturas';
const errores: string[] = [];

test.beforeEach(async ({ page }) => {
  errores.length = 0;
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
  await page.addInitScript(() => {
    window.tictacs = new Set();
    const [poner, quitar] = [window.setInterval.bind(window), window.clearInterval.bind(window)];
    window.setInterval = ((f: TimerHandler, ms?: number) => {
      const id = poner(f, ms);
      if (ms === 500) window.tictacs.add(id);
      return id;
    }) as typeof window.setInterval;
    window.clearInterval = (id) => {
      window.tictacs.delete(id as number);
      quitar(id);
    };
  });
});
test.afterEach(() => expect(errores).toEqual([]));

const abrir = async (page: Page, parametros: string) => {
  await page.goto(`tests/bichos/banco.html?${parametros}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
};

/** Juega quien tiene el turno, poniéndole antes la carta en la mano. */
const jugar = (page: Page, carta: number, objetivo?: object) =>
  page.evaluate(
    ([carta, objetivo]) => {
      const { turno } = banco.estado!.partida!;
      const mano = banco.estado!.privado.manos[turno!.jugadorId]! as number[];
      if (!mano.includes(carta as number)) mano[0] = carta as number;
      banco.hacer({ tipo: 'jugar', jugadorId: turno!.jugadorId, turnoId: turno!.id, carta, objetivo } as never);
    },
    [carta, objetivo] as const,
  );

const frenar = (page: Page, jugadorId: string) =>
  page.evaluate((jugadorId) => {
    const mano = banco.estado!.privado.manos[jugadorId]! as number[];
    if (!mano.includes(90)) mano[0] = 90;
    banco.hacer({ tipo: 'frenar', jugadorId, turnoId: banco.estado!.partida!.turno!.id } as never);
  }, jugadorId);

/** Sin tocar `revisado`, el motor creería que el anfitrión estuvo dormido y correría el límite. */
const vencer = (page: Page) =>
  page.evaluate(() => {
    banco.estado!.privado.revisado = 1_006_000;
    banco.vencer();
  });

/** Detiene la escena en `ms`, saca la captura y la deja terminar. */
async function momento(page: Page, escena: string, ms: number, nombre: string) {
  const raiz = page.locator(`[data-vuelo="${escena}"]`).first();
  await expect(raiz).toBeAttached();
  const animaciones = await raiz.evaluateHandle((el) => el.getAnimations({ subtree: true }).filter((a) => a.effect!.getComputedTiming().iterations !== Infinity));
  await animaciones.evaluate((todas, ms) => todas.forEach((a) => (a.pause(), (a.currentTime = ms))), ms);
  await page.screenshot({ path: `${CAPTURAS}/${nombre}.png` });
  await animaciones.evaluate((todas) => todas.forEach((a) => a.finish()));
}

const limpio = async (page: Page) => {
  await expect(page.locator('[data-vuelo]')).toHaveCount(0, { timeout: 6000 });
  expect(await page.evaluate(() => window.tictacs.size)).toBe(0);
};

/**
 * Qué se pinta encima del botón y de la cuenta, mirando una rejilla de puntos a lo largo de `ms` de animaciones.
 * Las capas no reciben toques: para que `elementsFromPoint` las vea, por un momento todo los recibe.
 */
const tapan = (page: Page) =>
  page.evaluate(() => {
    const todo = document.head.appendChild(document.createElement('style'));
    todo.textContent = '* { pointer-events: auto !important } [class*="_capa_"] { pointer-events: none !important }';
    const zonas = ['[data-ventana] [data-frenar]', '[data-ventana] [role="timer"]'].flatMap((s) => [...document.querySelectorAll(s)]); // el tablero no tiene botón
    const vuelos = document.getAnimations().filter((a) => a.effect!.getComputedTiming().iterations !== Infinity);
    const encima = new Set<string>();
    for (let ms = 0; ms <= 1500; ms += 50) {
      vuelos.forEach((a) => (a.pause(), (a.currentTime = ms)));
      for (const zona of zonas) {
        const r = zona.getBoundingClientRect();
        for (let x = 1; x < 12; x++) {
          for (const y of [0.25, 0.5, 0.75]) {
            const [arriba] = document.elementsFromPoint(r.x + (r.width * x) / 12, r.y + r.height * y);
            if (arriba && !arriba.closest('[data-ventana], [data-ancla="aire"]')) encima.add(arriba.closest('[data-pieza]')?.getAttribute('data-pieza') ?? arriba.className.toString());
          }
        }
      }
    }
    vuelos.forEach((a) => a.play());
    todo.remove();
    return [...encima];
  });

const PANTALLAS = [
  ['PC', 1366, 768, ''],
  ['celular', 360, 640, ''],
  ['tablero', 1366, 768, '&vista=tablero'],
] as const;

for (const [nombre, ancho, alto, vista] of PANTALLAS) {
  const en = `expansion&jugadores=4&mano=90,10,60${vista}`;

  test(`aire y burbuja en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `${en}&turno=j1`);
    await jugar(page, 23, { organo: 0 });
    const flota = page.locator('[data-ancla="aire"]');
    await expect(flota).toBeVisible();
    await expect(page.locator('[data-estela]')).toHaveCount(1);
    // Nunca el letrero de «me toca» ni una jugada suelta mientras está en el aire.
    await flota.evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)));
    await page.screenshot({ path: `${CAPTURAS}/${nombre}-aire.png` });
    expect(await tapan(page)).toEqual([]);
    await frenar(page, 'j0');
    await expect(page.locator('[data-burbuja="j0"]')).toBeAttached();
    await expect(flota).toHaveCount(0);
    await momento(page, 'burbuja', 640, `${nombre}-burbuja`);
    await vencer(page);
    await expect(page.locator('[data-burbuja]')).toHaveCount(0);
    await limpio(page);
  });

  test(`guante con burbuja en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `${en}&aire=j1>todos:66`);
    await expect(page.locator('[data-estela]')).toHaveCount(3);
    // Quien entra a mitad de la ventana la ve ya flotando.
    expect(await page.locator('[data-ancla="aire"]').evaluate((el) => el.getAnimations().length)).toBe(0);
    await frenar(page, 'j2');
    await expect(page.locator('[data-burbuja="j2"]')).toBeAttached();
    await expect(page.locator('[data-ancla="aire"]')).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${CAPTURAS}/${nombre}-guante.png` });
    await vencer(page);
    await limpio(page);
  });

  test(`mutante desde el aire y megamedicina en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `${en}&turno=j1`);
    await jugar(page, 74, { organo: 0 });
    await expect(page.locator('[data-ancla="aire"]')).toBeVisible();
    await page.waitForTimeout(600);
    await vencer(page);
    const escena = page.locator('[data-vuelo="bicho"]');
    await expect(escena.locator('[data-pieza="rayo"]')).toBeAttached();
    expect(await escena.locator('[data-pieza="carta"] use').first().getAttribute('href')).toBeTruthy();
    await momento(page, 'bicho', 620, `${nombre}-mutante`);
    await limpio(page);
    await abrir(page, `${en}`);
    await jugar(page, 83, { organo: 0 });
    await expect(page.locator('[data-pieza="jeringa"]')).toBeAttached();
    const t = await page.locator('[data-vuelo="medicina"] [data-pieza="jeringa"]').evaluate((el) => Number(el.getAnimations()[0]!.effect!.getTiming().delay));
    await momento(page, 'medicina', t + 420, `${nombre}-jeringa`);
    await limpio(page);
  });

  test(`frasco, cafecito y riñón en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `${en}`);
    await jugar(page, 98, { organo: 5 });
    const t = await page.locator('[data-pieza="tarro"]').evaluate((el) => Number(el.getAnimations()[0]!.effect!.getTiming().delay));
    await momento(page, 'frasco', t + 900, `${nombre}-frasco`);
    await limpio(page);
    await abrir(page, `${en}`);
    await jugar(page, 96);
    await expect(page.locator('[data-cafe]')).toBeAttached();
    const tz = await page.locator('[data-pieza="tazota"]').evaluate((el) => Number(el.getAnimations()[0]!.effect!.getTiming().delay));
    await momento(page, 'cafecito', tz + 300, `${nombre}-cafecito`);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${CAPTURAS}/${nombre}-acelerado.png` });
    await abrir(page, `${en}`);
    await jugar(page, 73);
    await expect(page.locator('[data-vuelo="organo"]')).toBeAttached();
    const c = await page.locator('[data-pieza="caida"]').evaluate((el) => Number(el.getAnimations()[0]!.effect!.getTiming().delay));
    // El órgano de verdad aparece a su tiempo, no al adelantar la escena.
    await page.waitForTimeout(c + 300);
    await momento(page, 'organo', c + 700, `${nombre}-rinon`);
    await limpio(page);
  });

  test(`trueque y sin efecto en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `${en}`);
    await jugar(page, 94, { jugador: 'j1' });
    await expect(page.locator('[data-ancla="aire"]')).toBeVisible();
    await vencer(page);
    const abanicos = page.locator('[data-pieza="abanico"]');
    await expect(abanicos).toHaveCount(2);
    // Solo dorsos: ninguna carta de la otra mano por su cara.
    expect(await abanicos.locator('use').evaluateAll((u) => [...new Set(u.map((x) => x.getAttribute('href')))])).toEqual(['#bx-reverso']);
    const t = await abanicos.first().evaluate((el) => Number(el.getAnimations()[0]!.effect!.getTiming().delay));
    await momento(page, 'trueque', t + 500, `${nombre}-trueque`);
    await limpio(page);
    await abrir(page, `${en}&aire=j1>0:23`);
    await page.evaluate(() => void banco.estado!.partida!.puestos[0]!.cuerpo.shift());
    await vencer(page);
    await expect(page.locator('[data-pieza="deshecha"]')).toBeAttached();
    await momento(page, 'sin_efecto', 650, `${nombre}-humo`);
    await limpio(page);
  });
}

test('expansión sin movimiento: aparece y desaparece', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  await abrir(page, 'expansion&jugadores=4&mano=90,10,60&turno=j1');
  await jugar(page, 23, { organo: 0 });
  await expect(page.locator('[data-ancla="aire"]')).toBeVisible();
  expect(await page.evaluate(() => document.querySelector('[data-estela]')!.parentElement!.getAnimations({ subtree: true }).length)).toBe(0);
  await frenar(page, 'j0');
  await expect(page.locator('[data-burbuja]')).toBeVisible();
  await expect(page.locator('[data-vuelo]')).toHaveCount(0);
  await vencer(page);
  await expect(page.locator('[data-burbuja]')).toHaveCount(0);
  expect(await page.evaluate(() => window.tictacs.size)).toBe(0);
});

for (const [nombre, ancho, alto, vista] of [PANTALLAS[0], PANTALLAS[1]]) {
  test(`un ataque a mitad de un vuelo no tapa el botón en ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await abrir(page, `expansion&jugadores=4&mano=10,90,60${vista}`);
    // Un Cafecito, un emote ajeno y, con su carta y el robo todavía volando, un ataque contra mí.
    await jugar(page, 96);
    await page.evaluate(() => {
      const { turno } = banco.estado!.partida!;
      banco.hacer({ tipo: 'terminar', jugadorId: turno!.jugadorId, turnoId: turno!.id } as never);
    });
    await expect.poll(() => page.evaluate(() => banco.estado!.partida!.turno!.jugadorId)).toBe('j1');
    await page.evaluate(() => banco.emoteDe('j1', 1));
    await jugar(page, 23, { organo: 0 });
    await expect(page.locator('[data-frenar]')).toBeVisible();
    await expect(page.locator('[data-vuelo]').first()).toBeAttached();
    expect(await tapan(page)).toEqual([]);
    await page.screenshot({ path: `${CAPTURAS}/${nombre}-a-mitad-de-vuelo.png` });
  });
}
