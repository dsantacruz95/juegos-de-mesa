// El panel con datos inventados: que se lea y se toque en cualquier pantalla, y qué dice cuando algo falta.
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';

/** Miércoles 30 de diciembre de 2026, 9 p. m. en Perú. */
const HOY = new Date('2026-12-31T02:00:00Z');
const CELULAR = { width: 390, height: 780 };
const TAMANOS = [
  [320, 568],
  [390, 780],
  [740, 360],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
] as const;
/** Tan ancha como la letra de algunos Android y de Linux. */
const ANCHA = 'body, button, input, select { font-family: Verdana, sans-serif !important; letter-spacing: 0.045em }';

const test = base.extend<{ errores: string[] }>({
  errores: [
    async ({ page }, usar) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
      await page.clock.setFixedTime(HOY);
      await usar(errores);
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

const boton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const abrir = async (page: Page, consulta = '') => {
  await page.goto(`panel/${consulta}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Panel de juegos' })).toBeVisible();
};
const partidas = async (page: Page) => Number((await page.getByRole('listitem').filter({ hasText: /partidas$/ }).first().locator('b').innerText()).replace(',', ''));

/** Lo que se corta, se sale o queda chico para el dedo. */
const revisar = (page: Page, tactil: boolean) =>
  page.evaluate((tactil) => {
    const mal: string[] = [];
    const ancho = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ancho) mal.push(`se desplaza de lado: ${document.documentElement.scrollWidth} > ${ancho}`);
    const visibles = [...document.querySelectorAll<HTMLElement>('main *')].filter((e) => e.checkVisibility() && !e.closest('.oculto, details:not([open]) > :not(summary)'));
    const llamar = (e: Element) => `${e.tagName.toLowerCase()} «${(e.textContent ?? '').trim().slice(0, 40)}»`;
    for (const e of visibles) {
      const r = e.getBoundingClientRect();
      if (!r.width) continue;
      if (r.right > ancho + 1 || r.left < -1) mal.push(`se sale: ${llamar(e)}`);
      // La cifra del día más alto es más ancha que su barra a propósito.
      if (e.matches('h1, h2, h3, p, button, b, th, td, ul > li') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') mal.push(`cortado: ${llamar(e)}`);
      if (tactil && e.matches('button, a[href], select, summary') && (r.height < 43.5 || r.width < 43.5)) mal.push(`chico (${Math.round(r.width)}×${Math.round(r.height)}): ${llamar(e)}`);
    }
    // Dos textos de una misma tarjeta no se montan.
    for (const fila of document.querySelectorAll('main li, main tbody tr')) {
      const cajas = [...fila.children].filter((e) => e.checkVisibility() && !e.matches('.oculto, i, em')).map((e) => [e, e.getBoundingClientRect()] as const);
      cajas.forEach(([a, x], i) =>
        cajas.slice(i + 1).forEach(([b, y]) => {
          if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) mal.push(`se montan: ${llamar(a)} y ${llamar(b)}`);
        }),
      );
    }
    return mal;
  }, tactil);

const accesible = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
};

const ESTADOS: [string, string, (page: Page) => Promise<unknown>][] = [
  ['con datos', '', (p) => expect(p.getByText('Jugando ahora')).toBeVisible()],
  ['con un juego que no está en el catálogo', '?datos=nuevo', (p) => expect(p.getByRole('listitem').filter({ hasText: 'adivina' })).toBeVisible()],
  ['sin nada todavía', '?datos=vacio', (p) => expect(p.getByText('No hay ninguna sala abierta.')).toBeVisible()],
  ['otra cuenta', '?datos=negado', (p) => p.getByText('Soy quien lleva los juegos').click()],
  ['sin conexión', '?datos=nunca&red=no', (p) => expect(p.getByRole('heading', { name: 'Sin conexión' })).toBeVisible()],
  ['cargando', '?datos=nunca', (p) => expect(p.getByText('Trayendo los números…')).toBeAttached()],
  ['sin haber entrado', '?cuenta=no', (p) => expect(p.getByRole('heading', { name: 'Entra para ver el panel' })).toBeVisible()],
];

for (const tactil of [true, false]) {
  test.describe(tactil ? 'con el dedo' : 'con ratón', () => {
    test.use({ hasTouch: tactil, isMobile: tactil, viewport: CELULAR });
    for (const [nombre, consulta, listo] of ESTADOS) {
      test(`${nombre}: cabe en todas las pantallas y se puede leer con ayudas`, async ({ page }) => {
        await page.goto(`panel/${consulta}`);
        await listo(page);
        await accesible(page);
        for (const letra of ['normal', 'ancha']) {
          if (letra === 'ancha') await page.addStyleTag({ content: ANCHA });
          for (const [width, height] of TAMANOS) {
            await page.setViewportSize({ width, height });
            const pestana = boton(page, 'Historial');
            for (const vista of (await pestana.isVisible()) ? ['Ahora', 'Historial'] : ['']) {
              if (vista) await boton(page, vista).click();
              expect(await revisar(page, tactil), `${width}×${height} ${vista}, letra ${letra}`).toEqual([]);
            }
          }
        }
        await accesible(page);
      });
    }
  });
}

test('en una laptop se ve entero, sin bajar', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page);
  await expect(page.getByText('Qué prefieren')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(768);
});

test('ahora: cuenta a quienes juegan, y aparte a quienes esperan', async ({ page }) => {
  await abrir(page);
  await expect(page.getByText('personas en 5 salas · 3 más esperando en 1 sala')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ahora' })).toContainText('28');
  await expect(page.getByRole('listitem').filter({ hasText: /^Ludo2 salas · 7 personas$/ })).toBeVisible();
  await expect(page.getByText('✓ Hay sitio')).toBeVisible();
  // 34 de las salas y la del panel.
  await expect(page.getByRole('region', { name: 'Ahora' })).toContainText('35de 100, aproximado');
});

for (const [uso, aviso] of [
  [59, '✓ Hay sitio'],
  [60, '! Se va llenando'],
  [85, '✕ Casi lleno'],
  [130, '✕ Casi lleno'],
] as const) {
  test(`con ${uso} conexiones dice «${aviso}»`, async ({ page }) => {
    await abrir(page, `?conexiones=${uso}`);
    await expect(page.getByText(aviso)).toBeVisible();
  });
}

test('los periodos y el juego filtran todo el historial', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await abrir(page);
  const barras = page.locator('ol > li');
  await expect(boton(page, '30 días')).toHaveAttribute('aria-pressed', 'true');
  await expect(barras).toHaveCount(30);
  const en30 = await partidas(page);

  await boton(page, '7 días').click();
  await expect(boton(page, '7 días')).toHaveAttribute('aria-pressed', 'true');
  await expect(boton(page, '30 días')).toHaveAttribute('aria-pressed', 'false');
  await expect(barras).toHaveCount(7);
  const en7 = await partidas(page);
  expect(en7).toBeLessThan(en30);

  await boton(page, '90 días').click();
  await expect(page.getByRole('heading', { name: 'Partidas por semana' })).toBeVisible();
  await expect(barras).toHaveCount(13);
  const en90 = await partidas(page);
  expect(en90).toBeGreaterThan(en30);

  await page.getByRole('combobox', { name: 'Juego' }).selectOption({ label: 'Ludo' });
  const deLudo = await partidas(page);
  expect(deLudo).toBeLessThan(en90);
  await expect(page.getByRole('heading', { name: 'Por juego', exact: true })).toHaveCount(0);
  await expect(page.getByText('Ludo en modo rápido')).toBeVisible();
  await expect(page.getByText('BICHOS con Viti')).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Juego' }).selectOption({ label: '¡Zas!' });
  await expect(page.getByRole('heading', { name: 'Qué prefieren' })).toHaveCount(0);
  await page.getByRole('combobox', { name: 'Juego' }).selectOption({ label: 'Todos los juegos' });
  expect(await partidas(page)).toBe(en90);
});

test('mientras llega un periodo más largo lo dice, y volver al corto no espera', async ({ page }) => {
  await abrir(page, '?historial=lento');
  await boton(page, '90 días').click();
  await expect(page.getByText('Trayendo el historial…')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Partidas por semana' })).toBeVisible();
  await boton(page, '7 días').click();
  await expect(page.getByRole('heading', { name: 'Partidas por día' })).toBeVisible();
});

test('en un celular las pestañas cambian la vista, y tocar una barra dice su día', async ({ browser }) => {
  const contexto = await browser.newContext({ viewport: CELULAR, hasTouch: true, isMobile: true, reducedMotion: 'reduce', baseURL: test.info().project.use.baseURL });
  const page = await contexto.newPage();
  await page.clock.setFixedTime(HOY);
  await abrir(page);
  await expect(page.getByRole('region', { name: 'Historial' })).toBeHidden();
  await boton(page, 'Historial').tap();
  await expect(boton(page, 'Historial')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Ahora' })).toBeHidden();
  const viernes = page.getByRole('listitem').filter({ hasText: 'viernes' }).filter({ hasText: '25 de diciembre' });
  const texto = (await viernes.innerText()).split('\n')[0]!;
  await viernes.tap();
  await expect(page.getByText(texto)).toHaveCount(2);
  await contexto.close();
});

test('otra cuenta no ve nada, y puede copiar su identificador', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('panel/?datos=negado');
  await expect(page.getByRole('heading', { name: 'Este panel no es para ti' })).toBeVisible();
  await expect(page.getByText('Jugando ahora')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Ir a los juegos' })).toHaveAttribute('href', '../');
  await page.getByText('Soy quien lleva los juegos').click();
  await boton(page, 'Copiar identificador').click();
  await expect(page.getByText('Copiado')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('yo');
});

test('si se va la conexión lo avisa y deja lo último; al volver, el aviso se quita', async ({ page }) => {
  await abrir(page);
  const conexion = (hay: boolean) => page.evaluate((si) => (window as unknown as { conexion: (si: boolean) => void }).conexion(si), hay);
  await conexion(false);
  await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeVisible();
  await expect(page.getByText('Jugando ahora')).toBeVisible();
  await conexion(true);
  await expect(page.getByText('Sin conexión')).toHaveCount(0);
});
