// La mesa de PC: que todo quepa en cualquier pantalla y que cada carta se juegue tocando el objetivo en su sitio.
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare const banco: Banco;

/** Cualquier error de la página hace fallar la prueba, la que sea. */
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

/** Con `CAPTURAS=carpeta` las capturas salen ahí. */
const CAPTURAS = process.env.CAPTURAS ?? 'node_modules/.cache/bichos-capturas';
const captura = (page: Page, nombre: string) => page.screenshot({ path: `${CAPTURAS}/${nombre}.png` });

async function abrir(page: Page, parametros = '') {
  await page.goto(`tests/bichos/banco.html?${parametros}`);
  await expect(page.getByRole('list', { name: 'Tu mano' })).toBeVisible();
}

const carta = (page: Page, nombre: string) =>
  page.getByRole('list', { name: 'Tu mano' }).getByRole('button', { name: new RegExp(`^${nombre}( órgano| tratamiento)?\\W+carta`, 'i') });
const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
const barra = (page: Page) => page.locator('[class*="_accion_"]');
const objetivos = (page: Page) => page.locator('[data-objetivo]');
const enviados = (page: Page) => page.evaluate(() => banco.enviados);
const cuerpoDe = (page: Page, id: string) =>
  page.evaluate((id) => banco.estado!.partida!.puestos.find((p) => p.id === id)!.cuerpo, id);

/** Nada se desplaza, ni se sale de la pantalla o de su sitio, ni queda más chico de lo debido. */
async function cabeTodo(page: Page, jugadores: number) {
  const faltas = await page.evaluate((jugadores) => {
    const faltas: string[] = [];
    const nombre = (e: Element) => e.getAttribute('data-ancla') ?? e.getAttribute('aria-label') ?? `${e.tagName} ${e.textContent?.slice(0, 30)}`;
    const caja = (e: Element) => e.getBoundingClientRect();
    const dentro = (e: Element, fuera: { left: number; top: number; right: number; bottom: number }, donde: string) => {
      const c = caja(e);
      if (c.left < fuera.left - 1 || c.top < fuera.top - 1 || c.right > fuera.right + 1 || c.bottom > fuera.bottom + 1) {
        faltas.push(`${nombre(e)} se sale de ${donde}`);
      }
    };
    const pantalla = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
    const d = document.documentElement;
    if (d.scrollWidth > innerWidth || d.scrollHeight > innerHeight) faltas.push('la página se desplaza');
    for (const e of document.querySelectorAll('main button, main select, main h1, main h2, main figcaption, main [data-ancla], main [role=timer]')) {
      // Los cuerpos vacíos y los textos solo para lector no ocupan.
      if (caja(e).width > 1 && !e.closest('.oculto')) dentro(e, pantalla, 'la pantalla');
    }
    for (const zona of document.querySelectorAll('ul[data-ancla^="cuerpo:"]')) {
      for (const li of zona.children) {
        dentro(li, caja(zona.parentElement!), `el sitio de ${nombre(zona)}`);
        if (li.getBoundingClientRect().width < 52) faltas.push(`órgano de ${li.getBoundingClientRect().width} px`);
      }
    }
    for (const e of document.querySelectorAll<HTMLElement>('[data-carta]')) {
      if (e.offsetWidth < 130 || e.offsetWidth > 200) faltas.push(`carta de ${e.offsetWidth} px`);
    }
    // Las tres franjas no se pisan.
    const [rivales, centro, cuerpo] = ['ul[aria-label="Los demás"]', 'section[aria-label="La mesa"]', 'section[aria-labelledby="mi-cuerpo"]'].map((s) =>
      caja(document.querySelector(s)!),
    );
    if (rivales!.bottom > centro!.top + 1) faltas.push('los rivales pisan el centro');
    if (centro!.bottom > cuerpo!.top + 1) faltas.push('el centro pisa lo mío');
    // Nada recortado por dentro.
    for (const e of document.querySelectorAll('[class*="_accion_"] > div, section[aria-label="La mesa"]')) {
      if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) faltas.push(`${nombre(e)} recorta su contenido`);
    }
    const anclas = ['mazo', 'descarte', 'centro'];
    for (let i = 0; i < jugadores; i++) anclas.push(`mano:j${i}`, `cuerpo:j${i}`);
    for (const ancla of anclas) {
      const n = document.querySelectorAll(`[data-ancla="${ancla}"]`).length;
      if (n !== 1) faltas.push(`ancla ${ancla}: ${n}`);
    }
    return faltas;
  }, jugadores);
  expect(faltas).toEqual([]);
}

const PANTALLAS = [
  [1024, 600],
  [1280, 720],
  [1366, 650],
  [1578, 1290],
  [1920, 1080],
  [2560, 1440],
] as const;

for (const [width, height] of PANTALLAS) {
  for (const jugadores of [2, 4, 6]) {
    test(`cabe en ${width} × ${height} con ${jugadores} y apodos anchos`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await abrir(page, `anchos&jugadores=${jugadores}`);
      await cabeTodo(page, jugadores);
      await captura(page, `pc-${width}x${height}-${jugadores}`);
      await page.addStyleTag({ content: '* { font-family: Verdana, sans-serif !important }' });
      await cabeTodo(page, jugadores);
    });
  }

  test(`cabe en ${width} × ${height} eligiendo, con lo más largo`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('tests/bichos/banco.html');
    await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
      document.head.insertAdjacentHTML('beforeend', '<style>* { font-family: Verdana, sans-serif !important }</style>');
    }));
    for (const [parametros, nombre, jugadores] of [
      ['anchos&mano=58,10,29', 'Estornudo', 6],
      ['anchos&jugadores=5&cinco&mano=63,11,29', 'Intercambio', 5],
      ['anchos&mano=67,10,29', 'Cambiazo', 6],
      ['anchos&mano=66,10,29', '¡Suelten todo!', 6],
    ] as const) {
      await abrir(page, parametros);
      await carta(page, nombre).click();
      await cabeTodo(page, jugadores);
      await captura(page, `pc-${width}x${height}-${jugadores}-${nombre.replace(/\W/g, '')}`);
    }
  });
}

test('órgano: se confirma y queda en mi cuerpo', async ({ page }) => {
  await abrir(page, 'mano=10,29,60');
  await carta(page, 'Cerebro').click();
  await expect(barra(page)).toContainText('Pones un cerebro: tendrás 2 de 4 sanos.');
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([10]);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Ana');
});

test('bicho: solo se encienden los órganos que lo admiten y la línea llega al elegido', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').click();
  await expect(objetivos(page)).toHaveCount(3);
  await expect(page.getByRole('heading', { name: 'Bicho azul: elige el órgano' })).toBeVisible();
  await expect(boton(page, 'Elige objetivo')).toBeDisabled();
  await boton(page, 'Cerebro, vacunado, de Eli').click();
  await expect(barra(page)).toContainText('Le quitas la vacuna al cerebro de Eli.');
  await expect(page.locator('[data-rayo]')).toHaveCount(1);
  await captura(page, 'pc-bicho');
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j5')).toContainEqual([12]);
  await expect(page.locator('[data-rayo]')).toHaveCount(0);
});

test('medicina: se toca el órgano propio', async ({ page }) => {
  await abrir(page, 'mano=42,10,60');
  await carta(page, 'Medicina verde').click();
  await boton(page, 'Estómago, infectado, de tu cuerpo').click();
  await expect(barra(page)).toContainText('Curas tu estómago.');
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([5]);
});

test('Mano larga: se toca el órgano en el panel del rival', async ({ page }) => {
  await abrir(page, 'mano=60,10,29');
  await carta(page, 'Mano larga').click();
  await expect(boton(page, /Corazón.*de /)).toHaveCount(0);
  await boton(page, 'Cerebro, libre, de Ana').click();
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([10]);
});

test('Intercambio: primero uno y luego solo sus parejas', async ({ page }) => {
  await abrir(page, 'mano=63,10,29');
  await carta(page, 'Intercambio').click();
  const todos = await objetivos(page).count();
  await boton(page, 'Cerebro, libre, de Ana').click();
  await expect(page.getByRole('heading', { name: /por cuál se cambia el cerebro/ })).toBeVisible();
  expect(await objetivos(page).count()).toBeLessThan(todos);
  await boton(page, 'Estómago, libre, de Beto').click();
  await expect(page.locator('[data-rayo]')).toHaveCount(2);
  await captura(page, 'pc-intercambio');
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j2')).toContainEqual([10]);
  expect(await cuerpoDe(page, 'j1')).toContainEqual([6]);
});

test('Cambiazo: se toca el panel entero', async ({ page }) => {
  await abrir(page, 'mano=67,10,29');
  await carta(page, 'Cambiazo').click();
  await expect(objetivos(page)).toHaveCount(5);
  await boton(page, /^Caro:/).click();
  await expect(barra(page)).toContainText('tú quedas con 2 sanos y Caro con 1');
  await captura(page, 'pc-cambiazo');
  await boton(page, 'Confirmar').click();
  expect(await cuerpoDe(page, 'j0')).toEqual([[11, 46, 47], [2]]);
});

test('Estornudo: el reparto está en el centro y los destinos se ven', async ({ page }) => {
  await abrir(page, 'mano=58,10,29');
  await carta(page, 'Estornudo').click();
  const listas = page.getByRole('region', { name: 'La mesa' }).getByRole('combobox');
  await expect(listas).toHaveCount(2);
  await expect(listas.first()).toBeFocused();
  await expect(page.locator('[data-rayo]')).toHaveCount(2);
  await captura(page, 'pc-estornudo');
  await boton(page, 'Confirmar').click();
  expect(await enviados(page)).toMatchObject([{ tipo: 'jugar', carta: 58 }]);
  expect((await cuerpoDe(page, 'j0')).filter((pila) => pila.length > 1)).toHaveLength(0);
});

test('¡Suelten todo! y descartar: se juegan desde la mesa', async ({ page }) => {
  await abrir(page, 'mano=66,10,29');
  await carta(page, '¡Suelten todo!').click();
  await expect(barra(page)).toContainText('pierden sus cartas y el turno');
  await boton(page, 'Confirmar').click();
  expect(await enviados(page)).toMatchObject([{ tipo: 'jugar', carta: 66 }]);
  await abrir(page);
  await boton(page, 'Descartar…').click();
  await carta(page, 'Bicho azul').click();
  await carta(page, 'Mano larga').click();
  await boton(page, 'Descartar 2 cartas').click();
  expect(await enviados(page)).toMatchObject([{ tipo: 'descartar', cartas: [29, 60] }]);
});

test('doble clic al confirmar: una sola jugada', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').click();
  await boton(page, 'Cerebro, libre, de Ana').click();
  await boton(page, 'Confirmar').dblclick();
  expect(await enviados(page)).toHaveLength(1);
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
});

test('solo con teclado: elegir, cancelar y jugar; el foco va y vuelve', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').focus();
  await page.keyboard.press('Enter');
  await expect(boton(page, 'Cerebro, libre, de Ana')).toBeFocused();
  await expect(page.locator('[data-rayo]')).toHaveCount(1);
  await captura(page, 'pc-teclado');
  await page.keyboard.press('Escape');
  await expect(carta(page, 'Bicho azul')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  for (let i = 0; i < 20 && !(await boton(page, 'Confirmar').evaluate((b) => b === document.activeElement)); i++) {
    await page.keyboard.press('Tab');
  }
  await expect(boton(page, 'Confirmar')).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await enviados(page)).toHaveLength(1);
  await expect(page.locator('[data-carta]').first()).toBeFocused();
});

test('cambiar de tamaño a mitad de la elección no pierde nada', async ({ page }) => {
  await abrir(page, 'mano=63,10,29');
  await carta(page, 'Intercambio').click();
  await boton(page, 'Cerebro, libre, de Ana').click();
  await page.setViewportSize({ width: 390, height: 780 });
  await expect(page.getByRole('region', { name: /por cuál se cambia el cerebro/ })).toBeVisible();
  await expect(boton(page, 'Cerebro, libre, de Ana')).toHaveAttribute('aria-pressed', 'true');
  await boton(page, 'Estómago, libre, de Beto').click();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(boton(page, 'Estómago, libre, de Beto')).toHaveAttribute('aria-pressed', 'true');
  await boton(page, 'Confirmar').click();
  expect(await enviados(page)).toMatchObject([{ tipo: 'jugar', carta: 63, objetivo: { organos: [10, 6] } }]);
});

test('detalle de un rival, registro y menú, a un clic', async ({ page }) => {
  await abrir(page);
  await boton(page, /^Caro 3 c/).click();
  await expect(page.getByRole('dialog', { name: 'Caro' })).toContainText('Cerebro, inmunizado');
  await boton(page, 'Cerrar').click();
  await boton(page, /^Última jugada: Ana infectó el corazón de Beto/).click();
  await expect(page.getByRole('dialog', { name: 'Lo que ha pasado' })).toContainText('Empieza Ana');
  await boton(page, 'Cerrar').click();
  await boton(page, 'Menú').click();
  await expect(page.getByRole('dialog', { name: 'Sala ABCDEF' })).toContainText('Aquí van las reglas.');
});

test('con tres sanos se avisa que falta uno, y con el cuarto se gana', async ({ page }) => {
  await abrir(page, 'casi&mano=42,11,29');
  await expect(page.getByText('¡Le falta 1!')).toBeVisible();
  await carta(page, 'Medicina verde').click();
  await boton(page, 'Estómago, infectado, de tu cuerpo').click();
  await boton(page, 'Confirmar').click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Ganaste!');
});

test('ninguna carta ajena está en la página', async ({ page }) => {
  await abrir(page);
  // Con cara: las tres mías y la de arriba del descarte.
  await expect(page.locator('main [class*="_carta_"]:not([class*="_reverso_"])')).toHaveCount(4);
  await expect(page.locator('[data-carta]')).toHaveCount(3);
});

for (const [caso, parametros, preparar] of [
  ['partida', '', null],
  ['objetivos', 'mano=29,10,60', 'Bicho azul'],
  ['cambiazo', 'mano=67,10,29', 'Cambiazo'],
  ['estornudo', 'mano=58,10,29', 'Estornudo'],
  ['turno ajeno', 'turno=j1', null],
] as const) {
  test(`accesibilidad sin faltas: ${caso}`, async ({ page }) => {
    await abrir(page, parametros);
    if (preparar) await carta(page, preparar).click();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('con «reducir movimiento» la mesa está quieta', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page, 'mano=29,10,60&pasado=55000');
  await carta(page, 'Bicho azul').click();
  const animados = await page.locator('*').evaluateAll((todos) => todos.filter((e) => getComputedStyle(e).animationName !== 'none').length);
  expect(animados).toBe(0);
});
