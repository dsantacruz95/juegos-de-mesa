// La vida de la mesa: cada jugada se ve, no deja rastro, no enseña cartas ajenas y se puede apagar.
// Nada depende de cuánto dura una animación: se anota lo que aparece y se espera a que se vaya.
import { expect, test as base, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare const banco: Banco;

interface Visto {
  tipo: string;
  piezas: string[];
  anchos: number[];
  texto: string;
  dibujos: string[];
}
declare global {
  interface Window {
    vistos: Visto[];
    /** El mayor número de jugadas que hubo a la vez. */
    aLaVez: number;
  }
}

const test = base.extend<{ sinErrores: void }>({
  sinErrores: [
    async ({ page }, usar) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
      await page.addInitScript(() => {
        window.vistos = [];
        window.aLaVez = 0;
        new MutationObserver((cambios) => {
          for (const nodo of cambios.flatMap((c) => [...c.addedNodes])) {
            if (!(nodo instanceof Element)) continue;
            const escenas = nodo.matches('[data-vuelo]') ? [nodo] : [...nodo.querySelectorAll('[data-vuelo]')];
            for (const escena of escenas) {
              const piezas = [...escena.querySelectorAll<HTMLElement>('[data-pieza]')];
              window.vistos.push({
                tipo: escena.getAttribute('data-vuelo')!,
                piezas: piezas.map((p) => p.dataset.pieza!),
                anchos: piezas.map((p) => parseFloat(p.style.width)),
                texto: escena.textContent ?? '',
                dibujos: [...escena.querySelectorAll('use')].map((u) => u.getAttribute('href')!),
              });
            }
          }
          window.aLaVez = Math.max(window.aLaVez, document.querySelectorAll('[data-vuelo]:not([data-vuelo="mi-turno"])').length);
        }).observe(document, { childList: true, subtree: true });
      });
      await usar();
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

/** Sin `vista`, quien juega; en el tablero no hay mano y los cuerpos están todos. */
async function abrir(page: Page, parametros = 'vista=tablero') {
  await page.goto(`tests/bichos/banco.html?${parametros}`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

type Jugada = { tipo: 'jugar'; carta: number; objetivo?: object } | { tipo: 'descartar'; cartas: number[] };
const jugar = (carta: number, objetivo?: object): Jugada => ({ tipo: 'jugar', carta, objetivo });
const descartar = (...cartas: number[]): Jugada => ({ tipo: 'descartar', cartas });

/** Le pone las cartas en la mano a quien tiene el turno y las juega. */
const hacer = (page: Page, jugada: Jugada) =>
  page.evaluate((jugada) => {
    const { turno } = banco.estado!.partida!;
    const mano = banco.estado!.privado.manos[turno!.jugadorId]!;
    const cartas = jugada.tipo === 'jugar' ? [jugada.carta] : jugada.cartas;
    cartas.forEach((c, i) => {
      if (!(mano as number[]).includes(c)) (mano as number[])[i] = c;
    });
    banco.hacer({ ...jugada, jugadorId: turno!.jugadorId, turnoId: turno!.id } as never);
  }, jugada);

const vistos = (page: Page) => page.evaluate(() => window.vistos);
const volando = (page: Page) => page.locator('[data-vuelo]');
/** Animaciones puestas desde el código: las de CSS son los personajes y el fondo. */
const sueltas = (page: Page) =>
  page.evaluate(
    () => document.getAnimations().filter((a) => !(a instanceof CSSAnimation) && !(a instanceof CSSTransition) && a.playState !== 'finished').length,
  );
const limpio = async (page: Page) => {
  await expect(volando(page)).toHaveCount(0, { timeout: 20_000 });
  await expect.poll(() => sueltas(page), { timeout: 20_000 }).toBe(0);
};

async function seVio(page: Page, tipo: string, pieza: string) {
  await expect.poll(async () => (await vistos(page)).filter((v) => v.tipo === tipo).flatMap((v) => v.piezas)).toContain(pieza);
  await limpio(page);
}

const JUGADAS: [string, string, Jugada, string, string, string?][] = [
  ['un órgano cae en su hueco', 'j0', jugar(13), 'organo', 'caida'],
  ['un bicho infecta', 'j0', jugar(29, { organo: 10 }), 'bicho', 'gota'],
  ['un bicho quita la vacuna', 'j0', jugar(29, { organo: 12 }), 'bicho', 'anillo-roto'],
  ['un bicho destruye', 'j0', jugar(22, { organo: 1 }), 'bicho', 'pedazo'],
  ['una medicina vacuna', 'j0', jugar(38, { organo: 0 }), 'medicina', 'anillo'],
  ['una medicina cura', 'j0', jugar(42, { organo: 5 }), 'medicina', 'cruz'],
  ['una medicina inmuniza', 'j1', jugar(51, { organo: 16 }), 'medicina', 'escudo'],
  ['Mano larga se lleva un órgano', 'j0', jugar(60, { organo: 10 }), 'ladron', 'mudanza'],
  ['el intercambio cruza dos órganos', 'j0', jugar(63, { organos: [0, 10] }), 'trasplante', 'mudanza'],
  ['el Cambiazo cruza los cuerpos', 'j0', jugar(67, { jugador: 'j1' }), 'error', 'mudanza'],
  ['el Estornudo hace saltar los bichos', 'j0', jugar(58, { reparto: [[25, 6], [37, 10]] }), 'contagio', 'bicho-salta'],
  ['Suelten todo manda las manos al descarte', 'j0', jugar(66), 'guante', 'reverso'],
  ['descartar', 'j0', descartar(29, 16), 'descarte', 'reverso'],
  ['ganar', 'j0', jugar(42, { organo: 5 }), 'gana', 'chispa', 'casi'],
];

for (const [nombre, turno, jugada, tipo, pieza, extra] of JUGADAS) {
  test(`${nombre} y no queda nada en la página`, async ({ page }) => {
    await abrir(page, `vista=tablero&turno=${turno}${extra ? `&${extra}` : ''}`);
    await hacer(page, jugada);
    await seVio(page, tipo, pieza);
  });
}

test('se acaba el tiempo', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => {
    banco.estado!.partida!.turno!.limite = 0;
    banco.hacer({ tipo: 'conexion', jugadorId: 'j1', conectado: true });
  });
  await seVio(page, 'tiempo', 'reloj');
});

test('se da vuelta el mazo y alguien se queda sin cartas', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => {
    const { privado } = banco.estado!;
    privado.mazo = [];
    privado.descarte = [];
    privado.manos.j1 = [];
  });
  await hacer(page, descartar(29));
  await seVio(page, 'volteo', 'reverso');
  await seVio(page, 'sin_cartas', 'onda');
});

test('alguien se va, la partida se detiene y otra reparte', async ({ page }) => {
  await abrir(page, 'vista=tablero&jugadores=2');
  await page.evaluate(() => banco.hacer({ tipo: 'salir', jugadorId: 'j1' }));
  await seVio(page, 'partida_detenida', 'onda');
  await seVio(page, 'salio', 'onda');

  // Varias vueltas de entrar, repartir e irse no dejan nada atrás.
  for (let i = 0; i < 3; i++) {
    await page.evaluate((id) => {
      banco.hacer({ tipo: 'unir', jugadorId: id, apodo: id });
      banco.hacer({ tipo: 'iniciar' });
    }, `n${i}`);
    await expect.poll(async () => (await vistos(page)).filter((v) => v.tipo === 'empieza').length).toBe(i + 1);
    await page.evaluate((id) => banco.hacer({ tipo: 'salir', jugadorId: id }), `n${i}`);
    await limpio(page);
  }
});

test('varias jugadas seguidas no se acumulan', async ({ page }) => {
  await abrir(page);
  await page.evaluate(async () => {
    for (let i = 0; i < 8; i++) {
      const { turno } = banco.estado!.partida!;
      const carta = banco.estado!.privado.manos[turno!.jugadorId]![0]!;
      banco.hacer({ tipo: 'descartar', jugadorId: turno!.jugadorId, turnoId: turno!.id, cartas: [carta as never] });
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r)));
    }
  });
  await expect.poll(async () => (await vistos(page)).length).toBeGreaterThan(2);
  expect(await page.evaluate(() => window.aLaVez)).toBeLessThanOrEqual(2);
  await limpio(page);
});

test('al entrar o recargar no se repite nada', async ({ page }) => {
  await abrir(page, '');
  await hacer(page, jugar(13));
  await limpio(page);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  // Un cambio sin sucesos nuevos tampoco repite.
  await page.evaluate(() => banco.hacer({ tipo: 'conexion', jugadorId: 'j1', conectado: false }));
  await expect(page.getByText('sin señal').first()).toBeVisible();
  expect(await vistos(page)).toEqual([]);
});

test('me toca: el letrero cruza una vez y se puede jugar mientras anima', async ({ page }) => {
  await abrir(page, 'turno=j5&mano=13,29,60');
  await hacer(page, descartar(9));
  await expect.poll(async () => (await vistos(page)).some((v) => v.tipo === 'mi-turno')).toBe(true);
  // Se detiene todo a medio vuelo: así la jugada ocurre con seguridad mientras anima.
  await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSAnimation || a.pause()));
  await expect(volando(page).first()).toBeAttached();
  const mano = page.getByRole('list', { name: 'Tu mano' });
  await expect(async () => {
    await mano.locator('[data-carta="13"]').click({ timeout: 2_000 });
    await page.getByRole('button', { name: 'Confirmar', exact: true }).click({ timeout: 2_000 });
  }).toPass();
  expect(await page.evaluate(() => banco.enviados.length)).toBe(1);
  await page.evaluate(() => document.getAnimations().forEach((a) => a instanceof CSSAnimation || a.play()));
  await limpio(page);
  expect((await vistos(page)).filter((v) => v.tipo === 'mi-turno')).toHaveLength(1);
});

test('lo que robo se da vuelta en mi mano', async ({ page }) => {
  await abrir(page, 'mano=13,29,60');
  await hacer(page, jugar(13));
  await seVio(page, 'organo', 'robo');
});

test('ninguna carta ajena oculta aparece en descartes ni en robos', async ({ page }) => {
  await abrir(page, 'turno=j5');
  // Cartas que no están en ningún otro sitio de la mesa.
  await page.evaluate(() => {
    (banco.estado!.privado.manos.j5 as number[]).splice(0, 3, 67, 66, 37);
  });
  await hacer(page, descartar(67, 66, 37));
  await expect.poll(async () => (await vistos(page)).filter((v) => v.tipo === 'descarte').length).toBe(1);
  await limpio(page);
  const ajenas = (await vistos(page)).filter((v) => v.tipo === 'descarte');
  expect(ajenas[0]!.piezas.filter((p) => p === 'reverso').length).toBeGreaterThanOrEqual(4);
  for (const v of ajenas) {
    expect(new Set(v.dibujos)).toEqual(new Set(['#bx-reverso']));
    expect(v.texto.replaceAll('BICHOS', '')).toBe('');
  }
});

test('en el celular la carta se muestra en la franja y el fondo está quieto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page, 'turno=j1');
  await hacer(page, jugar(3));
  await expect.poll(async () => (await vistos(page)).length).toBeGreaterThan(0);
  const [jugada] = await vistos(page);
  // Ni ícono ni la carta grande de la mesa de PC.
  expect(jugada!.anchos.filter((_, i) => jugada!.piezas[i] === 'carta')).toEqual([110]);
  await expect(page.locator('[data-fondo]')).toHaveCount(1);
  await limpio(page);
  expect(await page.evaluate(() => document.querySelector('[data-fondo]')!.getAnimations({ subtree: true }).length)).toBe(0);
});

test('con «reducir movimiento» nada se mueve', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page, 'turno=j5');
  await hacer(page, descartar(9));
  await hacer(page, jugar(13));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Ana');
  expect(await vistos(page)).toEqual([]);
  await expect(page.locator('[data-fondo]')).toHaveCount(0);
  // Los fundidos de color al cambiar de estado no son movimiento.
  expect(await page.evaluate(() => document.getAnimations().filter((a) => !(a instanceof CSSTransition)).length)).toBe(0);
});

test('con la pestaña oculta no se acumula nada y los bucles se detienen', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('[data-fondo]')).toHaveCount(1);
  const ocultar = (oculta: boolean) =>
    page.evaluate((oculta) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => oculta });
      document.dispatchEvent(new Event('visibilitychange'));
    }, oculta);
  await ocultar(true);
  await expect
    .poll(() => page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation && a.playState === 'running' && a.animationName.includes('derivar')).length))
    .toBe(0);
  await hacer(page, jugar(13));
  await hacer(page, descartar(3));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Beto');
  expect(await vistos(page)).toEqual([]);
  await ocultar(false);
  await limpio(page);
});

test('sin anclas no hay error', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => document.querySelectorAll('[data-ancla]').forEach((e) => e.removeAttribute('data-ancla')));
  await hacer(page, jugar(29, { organo: 10 }));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Ana');
  await limpio(page);
});

test('cada ancla aparece una sola vez, en el tablero y en el celular', async ({ page }) => {
  const repetidas = () =>
    page.evaluate(() => {
      const todas = [...document.querySelectorAll('[data-ancla]')].map((e) => e.getAttribute('data-ancla'));
      return todas.filter((a, i) => todas.indexOf(a) !== i);
    });
  await abrir(page);
  expect(await repetidas()).toEqual([]);
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page, '');
  expect(await repetidas()).toEqual([]);
});

test('en un tablero angosto la carta vuela directa y no hay fondo', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await abrir(page, 'vista=tablero&turno=j1');
  await hacer(page, jugar(3));
  await expect.poll(async () => (await vistos(page)).length).toBeGreaterThan(0);
  const [jugada] = await vistos(page);
  expect(jugada!.anchos.filter((_, i) => jugada!.piezas[i] === 'carta')).toEqual([56]);
  await expect(page.locator('[data-fondo]')).toHaveCount(0);
  await limpio(page);
});
