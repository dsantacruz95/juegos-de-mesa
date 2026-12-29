import { resolve } from 'node:path';
import { expect, test as base, type Page } from '@playwright/test';

const CAPTURAS = resolve(import.meta.dirname, '../../.ia/runs/20261229-ludo-y-ocho-locos/implementacion-ludo/mesa');
const CLAVE = 'jdm:ludo:mesa';
/** Origen fijo del reloj acelerado: así lo guardado sigue valiendo tras recargar. */
const ORIGEN = Date.now();

/** Lo que dice three cuando la prueba le quita la tarjeta gráfica. */
const SIN_TARJETA = /WebGL context/;

// Toda prueba comprueba que nada sale del equipo, que no se pide Firebase ni Google y que la página no falla.
const test = base.extend<{ vigia: void }>({
  vigia: [
    async ({ context }, usar) => {
      const malas: string[] = [];
      const errores: string[] = [];
      context.on('request', (r) => {
        const url = new URL(r.url());
        if (url.protocol === 'data:' || url.protocol === 'blob:') return;
        if (url.hostname !== '127.0.0.1' || /firebase|google|gstatic/i.test(url.href)) malas.push(url.href);
      });
      context.on('page', (p) => {
        p.on('pageerror', (e) => errores.push(e.message));
        p.on('console', (m) => m.type() === 'error' && !SIN_TARJETA.test(m.text()) && errores.push(m.text()));
      });
      // El azar sembrado: la misma partida en cada corrida.
      await context.addInitScript(() => {
        if (!location.protocol.startsWith('http')) return;
        let semilla = Number(sessionStorage.getItem('semilla') ?? 7);
        crypto.getRandomValues = <T extends ArrayBufferView | null>(lista: T) => {
          const numeros = lista as unknown as Uint32Array;
          for (let i = 0; i < numeros.length; i++) {
            semilla = (semilla * 48271) % 2147483647;
            numeros[i] = (semilla * 2) >>> 0;
          }
          sessionStorage.setItem('semilla', String(semilla));
          return lista;
        };
      });
      await usar();
      expect(malas, 'peticiones que no debían salir').toEqual([]);
      expect(errores, 'errores de la página').toEqual([]);
    },
    { auto: true },
  ],
});

/** El tiempo corre `veces` más rápido. */
const acelerar = (p: Page, veces: number) =>
  p.addInitScript(
    ([veces, origen]) => {
      const reloj = performance.now.bind(performance);
      const hora = Date.now;
      const esperar = window.setTimeout.bind(window);
      performance.now = () => reloj() * veces!;
      Date.now = () => origen! + (hora() - origen!) * veces!;
      window.setTimeout = ((f: () => void, ms = 0) => esperar(f, ms / veces!)) as typeof window.setTimeout;
    },
    [veces, ORIGEN],
  );

/** Sin tarjeta gráfica: se juega en 2D. */
const sin3D = (p: Page) =>
  p.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
      return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
    } as typeof original;
  });

const boton = (p: Page, nombre: string) => p.getByRole('button', { name: nombre, exact: true });
const abrir = (p: Page) => p.goto('tests/ludo/mesa.html');
const libre = (p: Page) => expect(p.locator('[data-guion="libre"]')).toBeVisible({ timeout: 20_000 });
const dado = (p: Page) => boton(p, 'Tirar el dado');
const victoria = (p: Page) => p.getByRole('dialog', { name: /¡Gana/ });

interface Guardada {
  v: number;
  estado: {
    partida: { fase: string; modo: string; largo: string; orden: number[]; puestos: { color: number; apodo: string; fichas: number[] }[]; turno: { id: number; color: number; paso: string; dado: number | null } | null };
    sucesos: { id: number; tipo: string }[];
  };
}
const guardada = (p: Page) => p.evaluate((clave) => JSON.parse(localStorage.getItem(clave)!), CLAVE) as Promise<Guardada>;

/** Juega solo: tira cuando puede y mueve la primera ficha que se ofrece, hasta `hasta`. */
const jugarHasta = (p: Page, hasta: 'elegir' | 'final') =>
  p.waitForFunction(
    (hasta) => {
      if (hasta === 'final' && document.querySelector('dialog[open]')) return true;
      if (!document.querySelector('[data-guion="libre"]')) return false;
      const ficha = document.querySelector<HTMLButtonElement>('button[data-ficha]');
      if (hasta === 'elegir' && ficha) return true;
      (ficha ?? document.querySelector<HTMLButtonElement>('button[aria-label="Tirar el dado"]'))?.click();
      return false;
    },
    hasta,
    { polling: 15, timeout: 80_000 },
  );

async function empezar(p: Page, cuantos: 2 | 3 | 4 = 4, { nombres = [] as string[], parejas = false } = {}) {
  await boton(p, String(cuantos)).click();
  const cajas = p.getByRole('textbox');
  for (const [i, nombre] of nombres.entries()) await cajas.nth(i).fill(nombre);
  if (parejas) await p.getByRole('button', { name: /^Parejas/ }).click();
  await boton(p, '¡Empezar!').click();
  await libre(p);
}

test('la preparación: viene lista para empezar y se cambia a gusto', async ({ page }) => {
  await abrir(page);
  await expect(page.getByRole('heading', { name: 'Ludo en la mesa' })).toBeVisible();
  await expect(boton(page, '4')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: /^Rápido/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('textbox')).toHaveCount(4);

  await boton(page, '2').click();
  await expect(page.getByRole('textbox')).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Parejas/ })).toHaveAttribute('aria-disabled', 'true');
  // Entre dos, enfrentados, y al cambiar de sitio siguen así.
  await boton(page, 'Cambiar de sitio a Celeste: ahora Celeste, abajo').click();
  await expect(boton(page, 'Cambiar de sitio a Magenta: ahora Magenta, izquierda')).toBeVisible();
  await expect(boton(page, 'Cambiar de sitio a Ámbar: ahora Ámbar, derecha')).toBeVisible();

  await boton(page, '4').click();
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani'];
  for (const [i, nombre] of nombres.entries()) await page.getByRole('textbox').nth(i).fill(nombre);
  await boton(page, 'Cambiar de sitio a Ana: ahora Magenta, izquierda').click();
  await page.getByRole('button', { name: /^Parejas/ }).click();
  await page.getByRole('button', { name: /^Clásico/ }).click();
  await boton(page, '¡Empezar!').click();
  await libre(page);
  const { partida } = (await guardada(page)).estado;
  expect(partida.modo).toBe('parejas');
  expect(partida.largo).toBe('clasico');
  expect(partida.puestos.map((x) => x.color)).toEqual([0, 1, 2, 3]);
  expect(partida.puestos.find((x) => x.color === 2)!.apodo).toBe('Ana');
});

test('«Volver» sale del modo mesa', async ({ page }) => {
  await abrir(page);
  await boton(page, 'Volver').click();
  await expect(boton(page, 'Volver a la mesa')).toBeVisible();
});

for (const [cuantos, parejas] of [[2, false], [4, false], [4, true]] as const) {
  test(`partida completa de ${cuantos}${parejas ? ' en parejas' : ''}, y otra con los mismos`, async ({ page }) => {
    await acelerar(page, 25);
    await sin3D(page);
    await abrir(page);
    const nombres = ['Ana', 'Beto', 'Caro', 'Dani'].slice(0, cuantos);
    await empezar(page, cuantos, { nombres, parejas });
    await jugarHasta(page, 'final');

    const { partida } = (await guardada(page)).estado;
    expect(partida.fase).toBe('finPartida');
    const ganan = partida.orden.slice(0, parejas ? 2 : 1).map((c) => partida.puestos.find((x) => x.color === c)!);
    for (const g of ganan) expect(g.fichas).toEqual([56, 56]);
    await expect(page.getByRole('heading', { name: `${parejas ? '¡Ganan' : '¡Gana'} ${ganan.map((g) => g.apodo).join(' y ')}!` })).toBeVisible();

    await boton(page, 'Otra partida').click();
    await libre(page);
    const otra = (await guardada(page)).estado.partida;
    expect(otra.fase).toBe('jugando');
    expect(otra.modo).toBe(partida.modo);
    expect(otra.puestos.map((x) => [x.color, x.apodo])).toEqual(partida.puestos.map((x) => [x.color, x.apodo]));
  });
}

test('solo responde el dado de quien juega, y un doble toque es un solo tiro', async ({ page }) => {
  await abrir(page);
  await empezar(page);
  const antes = await guardada(page);
  const turno = antes.estado.partida.turno!;
  await expect(dado(page)).toHaveCount(1);
  // El botón está en el lado de quien juega, girado hacia allí.
  await expect(page.locator(`[data-lugar="${turno.color}"]`)).toHaveAttribute('data-turno', 'true');
  for (const color of [0, 1, 2, 3].filter((c) => c !== turno.color)) await page.locator(`[data-lugar="${color}"]`).click();
  await page.locator('[data-zona="tablero"]').click();
  expect(await guardada(page)).toEqual(antes);

  await dado(page).dblclick();
  await expect.poll(async () => (await guardada(page)).estado.sucesos.filter((s) => s.tipo === 'dado').length).toBe(1);
});

test('pausa, ayuda, silencio y salir con confirmación: la partida queda guardada', async ({ page }) => {
  await abrir(page);
  await empezar(page);
  await boton(page, 'Pausa y menú').click();
  await expect(page.getByRole('dialog', { name: 'Pausa' })).toBeVisible();
  await boton(page, 'Cómo se juega').click();
  await expect(page.getByText('A la meta se entra con el número justo.')).toBeVisible();
  await boton(page, 'Sonido: encendido').click();
  await expect(boton(page, 'Sonido: apagado')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await boton(page, 'Pausa y menú').click();
  await boton(page, 'Salir').click();
  await boton(page, 'No').click();
  await boton(page, 'Salir').click();
  await boton(page, 'Sí').click();
  await boton(page, 'Volver a la mesa').click();
  await expect(boton(page, 'Seguir la partida')).toBeVisible();
});

test('recargar con el dado rodando o eligiendo ficha retoma la partida exacta', async ({ page }) => {
  await abrir(page);
  await empezar(page);

  await dado(page).click();
  const rodando = await guardada(page);
  await page.reload();
  await expect(page.getByRole('heading', { name: '¡Quedó a medias!' })).toBeVisible();
  await boton(page, 'Seguir la partida').click();
  await libre(page);
  expect(await guardada(page)).toEqual(rodando);

  await jugarHasta(page, 'elegir');
  const eligiendo = await guardada(page);
  const fichas = await page.locator('button[data-ficha]').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')));
  await page.reload();
  await boton(page, 'Seguir la partida').click();
  await libre(page);
  expect(await guardada(page)).toEqual(eligiendo);
  await expect(page.locator('button[data-ficha]')).toHaveCount(fichas.length);
  for (const nombre of fichas) await expect(boton(page, nombre!)).toBeVisible();
  await page.locator('button[data-ficha]').first().click();
  await expect.poll(async () => (await guardada(page)).estado.partida.turno!.id).toBeGreaterThan(eligiendo.estado.partida.turno!.id);
});

test('recargar en la victoria la vuelve a mostrar', async ({ page }) => {
  await acelerar(page, 25);
  await sin3D(page);
  await abrir(page);
  await empezar(page, 2, { nombres: ['Ana', 'Beto'] });
  await jugarHasta(page, 'final');
  const titulo = await victoria(page).getByRole('heading').textContent();
  await page.reload();
  await expect(victoria(page).getByRole('heading')).toHaveText(titulo!);
  // Con Escape no se pierde.
  await page.keyboard.press('Escape');
  await expect(victoria(page)).toBeVisible();
  await boton(page, 'Cambiar jugadores').click();
  await expect(page.getByRole('textbox').first()).toHaveValue('Ana');
});

test('lo guardado dañado o de otra versión se descarta sin romper nada', async ({ page }) => {
  await abrir(page);
  await empezar(page);
  const buena = await guardada(page);
  const sinTurno = structuredClone(buena);
  sinTurno.estado.partida.turno = { ...sinTurno.estado.partida.turno!, color: 3 };
  sinTurno.estado.partida.puestos = sinTurno.estado.partida.puestos.slice(0, 2);
  for (const mala of ['esto no es JSON', '{}', 'null', JSON.stringify({ ...buena, v: 2 }), JSON.stringify(sinTurno)]) {
    await page.evaluate(([clave, texto]) => localStorage.setItem(clave!, texto!), [CLAVE, mala]);
    await page.reload();
    await expect(boton(page, '¡Empezar!')).toBeVisible();
    expect(await page.evaluate((clave) => localStorage.getItem(clave), CLAVE)).toBeNull();
  }
});

// --- Tamaños ---

const TAMANOS = [[320, 568], [360, 640], [640, 360], [768, 1024], [1366, 768], [1920, 1080]] as const;
const LETRAS_ANCHAS = '*{font-family:Verdana,sans-serif!important;letter-spacing:.045em!important}';
/** Los más largos que caben en la caja. */
const LARGOS = ['Maximiliano', 'WWWWWWWWWWWW', 'Guillermina', 'Hugo'];

/** Cada control mide 44 px o más, cabe en la pantalla y no está tapado. Lo que se desplaza, se trae antes. */
async function controlesSanos(p: Page, donde: string) {
  const malos = await p.evaluate(() => {
    const raiz = document.querySelector('dialog[open]') ?? document;
    return [...raiz.querySelectorAll<HTMLElement>('button, input')].flatMap((e) => {
      // Al centro: el pie de la preparación queda pegado abajo.
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      const nombre = e.getAttribute('aria-label') ?? e.textContent ?? '';
      const encima = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const bien = r.width >= 43.5 && r.height >= 43.5 && r.left >= -0.5 && r.top >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && (e === encima || e.contains(encima));
      return bien ? [] : [`${nombre}: ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}×${Math.round(r.height)}`];
    });
  });
  expect(malos, donde).toEqual([]);
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${donde}: de lado`).toBeLessThanOrEqual(0);
}

/** Los textos de cada lado de la mesa quedan dentro de su lugar, y los lugares no pisan el tablero. */
async function mesaSana(p: Page, donde: string) {
  const malos = await p.evaluate(() => {
    const caja = (e: Element) => e.getBoundingClientRect();
    const tablero = caja(document.querySelector('[data-zona="tablero"]')!);
    const menu = caja(document.querySelector('button[aria-label="Pausa y menú"]')!);
    const pisa = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    return [...document.querySelectorAll('section[data-lugar]')].flatMap((lado) => {
      const marco = caja(lado);
      const fuera = [...lado.querySelectorAll('p, button, [data-zona="dado"], [data-mascota]')].filter((e) => {
        const r = caja(e);
        return r.left < marco.left - 1 || r.right > marco.right + 1 || r.top < marco.top - 1 || r.bottom > marco.bottom + 1;
      });
      return [
        ...fuera.map((e) => `lado ${lado.getAttribute('data-lugar')}: se sale ${e.tagName} «${e.textContent}»`),
        ...(pisa(marco, tablero) ? [`lado ${lado.getAttribute('data-lugar')} pisa el tablero`] : []),
        ...(pisa(marco, menu) ? [`lado ${lado.getAttribute('data-lugar')} pisa el menú`] : []),
      ];
    });
  });
  expect(malos, donde).toEqual([]);
}

test('nada se corta ni baja de 44 px, con letras anchas', async ({ page }) => {
  test.setTimeout(240_000);
  await acelerar(page, 25);
  await sin3D(page);
  await abrir(page);
  await page.addStyleTag({ content: LETRAS_ANCHAS });
  for (const [i, nombre] of LARGOS.entries()) await page.getByRole('textbox').nth(i).fill(nombre);
  for (const [w, h] of TAMANOS) {
    await page.setViewportSize({ width: w, height: h });
    await controlesSanos(page, `preparación ${w}×${h}`);
  }
  for (const cuantos of [2, 4] as const) {
    await boton(page, String(cuantos)).click();
    await boton(page, '¡Empezar!').click();
    await libre(page);
    for (const [w, h] of TAMANOS) {
      await page.setViewportSize({ width: w, height: h });
      await libre(page);
      await mesaSana(page, `${cuantos} jugadores ${w}×${h}`);
      await controlesSanos(page, `${cuantos} jugadores ${w}×${h}`);
    }
    await boton(page, 'Pausa y menú').click();
    await boton(page, 'Cómo se juega').click();
    for (const [w, h] of TAMANOS) {
      await page.setViewportSize({ width: w, height: h });
      await controlesSanos(page, `pausa ${w}×${h}`);
    }
    await page.keyboard.press('Escape');
    if (cuantos === 2) {
      await boton(page, 'Pausa y menú').click();
      await boton(page, 'Salir').click();
      await boton(page, 'Sí').click();
      await boton(page, 'Volver a la mesa').click();
      for (const [w, h] of TAMANOS) {
        await page.setViewportSize({ width: w, height: h });
        await controlesSanos(page, `a medias ${w}×${h}`);
      }
      await boton(page, 'Nueva').click();
    }
  }
  await jugarHasta(page, 'final');
  for (const [w, h] of TAMANOS) {
    await page.setViewportSize({ width: w, height: h });
    await controlesSanos(page, `victoria ${w}×${h}`);
  }
});

// --- Capturas, para mirarlas ---

test('capturas', async ({ page }) => {
  test.skip(!process.env.CAPTURAS, 'solo a pedido: CAPTURAS=1');
  test.setTimeout(240_000);
  const foto = (nombre: string) => page.screenshot({ path: `${CAPTURAS}/${nombre}.png` });
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page);
  for (const [i, nombre] of ['Ana', 'Beto', 'Caro', 'Dani'].entries()) await page.getByRole('textbox').nth(i).fill(nombre);
  await page.getByRole('heading').click();
  await foto('preparacion-390x780');
  await page.setViewportSize({ width: 320, height: 568 });
  await foto('preparacion-320x568');
  await page.setViewportSize({ width: 640, height: 360 });
  await foto('preparacion-640x360');
  await page.setViewportSize({ width: 390, height: 780 });
  await boton(page, '¡Empezar!').click();
  await libre(page);
  const vistos = new Set<number>();
  // Se juega hasta haber visto el dado en los cuatro lados.
  for (let i = 0; i < 40 && vistos.size < 4; i++) {
    const { turno } = (await guardada(page)).estado.partida;
    if (turno!.paso === 'tirar' && !vistos.has(turno!.color)) {
      await page.waitForTimeout(600);
      await foto(`lado-${turno!.color}-390x780`);
      vistos.add(turno!.color);
    }
    await (turno!.paso === 'elegir' ? page.locator('button[data-ficha]').first() : dado(page)).click();
    await libre(page);
  }
  await jugarHasta(page, 'elegir');
  await page.waitForTimeout(600);
  await foto('elegir-390x780');
  for (const [w, h] of [[320, 568], [640, 360], [768, 1024], [1366, 768]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(800);
    await foto(`partida-${w}x${h}`);
  }
  await page.setViewportSize({ width: 390, height: 780 });
  await boton(page, 'Pausa y menú').click();
  await foto('pausa-390x780');
  await page.keyboard.press('Escape');
  await page.reload();
  await foto('a-medias-390x780');
  await boton(page, 'Nueva').click();
  await boton(page, '2').click();
  await boton(page, '¡Empezar!').click();
  await libre(page);
  await page.waitForTimeout(600);
  await foto('dos-390x780');
});

test('capturas de la victoria y del 2D', async ({ page }) => {
  test.skip(!process.env.CAPTURAS, 'solo a pedido: CAPTURAS=1');
  await acelerar(page, 25);
  await sin3D(page);
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page);
  await empezar(page, 4, { nombres: ['Ana', 'Beto', 'Caro', 'Dani'], parejas: true });
  await page.screenshot({ path: `${CAPTURAS}/2d-390x780.png` });
  await jugarHasta(page, 'final');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${CAPTURAS}/victoria-390x780.png` });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.screenshot({ path: `${CAPTURAS}/victoria-320x568.png` });
});
