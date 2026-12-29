// La partida de Ludo en el banco (`banco.html`), sin salas ni red. Casi todo en 2D: aquí se miran las pantallas.
import { expect, test, type Page } from '@playwright/test';

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 780],
  [640, 360],
  [1366, 768],
  [1920, 1080],
] as const;

const CASOS: { n: number; caso?: string; modo?: string; largo?: string; yo?: string }[] = [
  { n: 2 },
  { n: 3, caso: 'ajeno' },
  { n: 4, caso: 'elige' },
  { n: 4, caso: 'juntas' },
  { n: 4, caso: 'auto' },
  { n: 4, caso: 'corte', largo: 'rapido' },
  { n: 4, modo: 'parejas', caso: 'turno' },
  { n: 4, modo: 'parejas', caso: 'pareja' },
  { n: 4, caso: 'ajeno', yo: 'tele' },
  { n: 4, caso: 'fin' },
];

const ANCHAS = '* { font-family: Verdana, sans-serif !important; letter-spacing: 0.045em !important; }';

async function abrir(page: Page, consulta = 'sinwebgl'): Promise<string[]> {
  const errores: string[] = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`tests/ludo/banco.html?${consulta}`);
  await expect(page.locator('[data-escena]')).toBeVisible({ timeout: 40_000 });
  return errores;
}

const poner = async (page: Page, caso: object) => {
  await page.evaluate((c) => window.api.caso(c), caso);
  await libre(page);
};
const libre = (page: Page) => expect(page.locator('[data-escena]')).toHaveAttribute('data-guion', 'libre', { timeout: 20_000 });
const enviados = (page: Page) => page.evaluate(() => window.api.enviados);

/** Todo lo que está mal de un vistazo: botones fuera, chicos, sin nombre o encimados, desplazamiento y textos cortados. */
const fallas = (page: Page) =>
  page.evaluate(() => {
    const malas: string[] = [];
    const raiz = document.documentElement;
    if (raiz.scrollWidth > innerWidth || raiz.scrollHeight > innerHeight) malas.push(`desplazamiento ${raiz.scrollWidth}×${raiz.scrollHeight}`);
    const botones = [...document.querySelectorAll('button')]
      .map((b) => ({ b, r: b.getBoundingClientRect(), nombre: (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() }))
      .filter(({ r }) => r.width > 0);
    for (const { b, r, nombre } of botones) {
      const cual = nombre || b.outerHTML.slice(0, 80);
      if (!nombre) malas.push(`sin nombre: ${cual}`);
      if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) malas.push(`fuera: ${cual}`);
      if (r.width < 43.5 || r.height < 43.5) malas.push(`chico: ${cual} ${r.width}×${r.height}`);
    }
    botones.forEach((a, i) =>
      botones.slice(i + 1).forEach((c) => {
        const x = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left);
        const y = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
        if (x > 2 && y > 2) malas.push(`encimados: ${a.nombre} / ${c.nombre}`);
      }),
    );
    for (const h of document.querySelectorAll<HTMLElement>('main h1, main header p')) {
      if (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 4) malas.push(`texto cortado: ${h.textContent}`);
    }
    for (const e of document.querySelectorAll('[data-placa], [data-placa] em, [data-zona]')) {
      const r = e.getBoundingClientRect();
      if (r.left < -0.5 || r.right > innerWidth + 0.5 || r.top < -0.5 || r.bottom > innerHeight + 0.5) malas.push(`fuera: ${e.textContent || 'zona'}`);
    }
    const tablero = document.querySelector('[data-zona="tablero"]')!.getBoundingClientRect();
    if (Math.min(tablero.width, tablero.height) < Math.min(innerWidth, innerHeight) * 0.6) malas.push(`tablero chico: ${tablero.width}×${tablero.height}`);
    return malas;
  });

for (const [ancho, alto] of TAMANOS) {
  test(`cabe todo en ${ancho}×${alto}, también con letras anchas`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    const errores = await abrir(page);
    for (const letras of ['', ANCHAS]) {
      if (letras) await page.addStyleTag({ content: letras });
      for (const caso of CASOS) {
        await poner(page, caso);
        // Las píldoras se reparten al dibujar.
        if (['elige', 'juntas', 'pareja'].includes(caso.caso!)) await expect(page.locator('[data-ficha]').first()).toBeVisible();
        expect.soft(await fallas(page), `${JSON.stringify(caso)}${letras && ' con letras anchas'}`).toEqual([]);
      }
    }
    expect(errores).toEqual([]);
  });
}

test('lo que dice cada pantalla: turno, pareja, automático y tele', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page);
  const titulo = page.getByRole('heading', { level: 1 });
  const tirar = page.getByRole('button', { name: 'Tirar el dado' });

  await poner(page, { n: 4 });
  await expect(titulo).toHaveText('¡Tu turno!');
  await expect(tirar).toBeVisible();
  await expect(page.getByRole('timer')).toBeVisible();

  await poner(page, { n: 4, caso: 'ajeno' });
  await expect(titulo).toHaveText(/^Turno de /);
  await expect(tirar).toHaveCount(0);
  await expect(page.locator('[data-ficha]')).toHaveCount(0);

  await poner(page, { n: 4, modo: 'parejas' });
  await expect(page.locator('[data-placa]', { hasText: 'tu pareja' })).toContainText('Beto');

  await poner(page, { n: 4, modo: 'parejas', caso: 'pareja' });
  await expect(titulo).toContainText('Mueves por Beto');
  await expect(page.locator('[data-placa]', { hasText: 'juegas tú' })).toContainText('Beto');
  await expect(page.getByRole('status')).toContainText('elige una ficha de Beto');

  await poner(page, { n: 4, caso: 'corte' });
  await expect(page.locator('[data-placa]', { hasText: 'sin señal' })).toHaveCount(1);

  await poner(page, { n: 4, caso: 'auto' });
  await page.getByRole('button', { name: 'Aquí estoy' }).click();
  expect(await enviados(page)).toEqual([['volvi']]);
  await expect(page.getByRole('button', { name: 'Aquí estoy' })).toHaveCount(0);

  await poner(page, { n: 4, caso: 'ajeno', yo: 'tele' });
  await expect(page.getByRole('button', { name: /Tirar|Emotes|Lanzar/ })).toHaveCount(0);

  await page.getByRole('button', { name: 'Cómo se juega' }).click();
  await expect(page.getByRole('dialog', { name: 'Cómo se juega' })).toContainText('unos 40 minutos entre 4');
});

test('un turno con el teclado: se tira una sola vez, se elige y se cuenta lo que pasó', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  const errores = await abrir(page);
  await poner(page, { n: 2 });
  const estado = page.getByRole('status');
  await page.evaluate(() => (window.api.dado = 6));
  const tirar = page.getByRole('button', { name: 'Tirar el dado' });
  await tirar.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  expect((await enviados(page)).filter((e) => e[0] === 'tirar')).toHaveLength(1);
  // Mientras rueda no se puede tocar nada, ni se adelanta el número.
  await expect(page.locator('[data-escena]')).toHaveAttribute('data-guion', 'ocupado');
  await expect(estado).not.toContainText('Sacaste');
  await expect(page.locator('[data-ficha]').first()).toBeFocused({ timeout: 10_000 });
  await expect(estado).toContainText('Sacaste 6');
  await expect(page.getByRole('group', { name: /Sacaste 6/ })).toBeVisible();
  await page.keyboard.press('Enter');
  expect((await enviados(page)).filter((e) => e[0] === 'mover')).toHaveLength(1);
  await expect(estado).toContainText(/Avanzaste|Sacaste una ficha|Te comiste/, { timeout: 10_000 });
  // Con 6 me vuelve a tocar: el foco queda en «Tirar».
  await expect(tirar).toBeFocused();

  // Con 4 pasa el turno: queda en la bandeja del dado.
  await page.evaluate(() => (window.api.dado = 4));
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-ficha]').first()).toBeFocused({ timeout: 10_000 });
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/^Turno de /, { timeout: 10_000 });
  await libre(page);
  await expect(page.locator('[data-dado]')).toBeFocused();
  expect(errores).toEqual([]);
});

test('el final no tapa la victoria: primero se anuncia y después aparece', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page);
  await poner(page, { n: 4, caso: 'fin' });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Ganaste!');
  await expect(page.getByRole('dialog', { name: 'Final' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Final' })).toBeVisible({ timeout: 10_000 });
});

// Para mirarlas a ojo: CAPTURAS=<carpeta> npm run test:ludo-pantallas -- -g capturas
test('capturas', async ({ page }) => {
  const carpeta = process.env.CAPTURAS;
  test.skip(!carpeta, 'solo a pedido');
  test.setTimeout(180_000);
  const errores = await abrir(page, '');
  const foto = async (nombre: string, ancho: number, alto: number, caso: object, antes?: () => Promise<unknown>) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await poner(page, caso);
    await page.waitForTimeout(1_200);
    await antes?.();
    await page.screenshot({ path: `${carpeta}/${nombre}.png` });
  };
  await foto('celular-390-mi-turno', 390, 780, { n: 4 });
  await foto('celular-390-elige', 390, 780, { n: 4, caso: 'elige' });
  await foto('celular-320-elige', 320, 568, { n: 4, caso: 'juntas' });
  await foto('celular-320-parejas', 320, 568, { n: 4, modo: 'parejas', caso: 'pareja' });
  await foto('celular-640-echado', 640, 360, { n: 4, caso: 'elige' });
  await foto('celular-390-auto', 390, 780, { n: 3, caso: 'auto' });
  await foto('pc-1366', 1366, 768, { n: 4, caso: 'elige' });
  await foto('pc-1366-parejas', 1366, 768, { n: 4, modo: 'parejas', caso: 'pareja' });
  await foto('tele-1920', 1920, 1080, { n: 4, caso: 'ajeno', yo: 'tele' });
  await foto('pc-1366-final', 1366, 768, { n: 4, caso: 'fin' });
  await foto('pc-1366-objeto-en-vuelo', 1366, 768, { n: 4 }, async () => {
    await page.evaluate(() => window.api.oir('j1', 40 + 0 * 4 + 0));
    await page.waitForTimeout(380);
  });
  await foto('celular-390-objeto-en-vuelo', 390, 780, { n: 4, caso: 'ajeno' }, async () => {
    await page.evaluate(() => window.api.oir('j1', 40 + 4 * 4 + 0));
    await page.waitForTimeout(400);
  });
  await foto('celular-390-lanzar', 390, 780, { n: 4 }, () => page.getByRole('button', { name: 'Lanzar algo' }).click());
  await page.keyboard.press('Escape');
  await foto('celular-320-emotes', 320, 568, { n: 4 }, () => page.getByRole('button', { name: 'Emotes' }).click());
  expect(errores).toEqual([]);
});
