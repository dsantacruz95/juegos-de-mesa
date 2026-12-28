// La partida en el celular: cada tipo de carta, lo que no debe pasar y que todo quepa.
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
const barra = (page: Page) => page.locator('[class*="_barra_"]');
const objetivos = (page: Page) => page.getByRole('region', { name: /¿|elige|Ahora|Estornudo/ }).getByRole('button');
const enviados = (page: Page) => page.evaluate(() => banco.enviados);
const cuerpoDe = (page: Page, id: string) =>
  page.evaluate((id) => banco.estado!.partida!.puestos.find((p) => p.id === id)!.cuerpo, id);

test('órgano: un resumen, confirmar y queda en mi cuerpo', async ({ page }) => {
  await abrir(page, 'mano=10,29,60');
  await captura(page, '01-mi-turno');
  await carta(page, 'Cerebro').tap();
  await expect(barra(page)).toContainText('Pones un cerebro: tendrás 2 de 4 sanos.');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([10]);
  await expect(page.getByRole('status')).toContainText('Fito puso un cerebro. Turno de Ana.');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Ana');
});

test('bicho: solo órganos que lo admiten, y se dice qué va a pasar', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').tap();
  // Cerebro libre de Ana, vacunado de Eli y el multicolor de Eli. El inmune de Caro no sale.
  await expect(objetivos(page)).toHaveCount(3);
  await expect(boton(page, 'Elige arriba')).toBeDisabled();
  await boton(page, 'Cerebro, vacunado, de Eli').tap();
  await expect(barra(page)).toContainText('Le quitas la vacuna al cerebro de Eli.');
  await captura(page, '02-bicho-elegir');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j5')).toContainEqual([12]);
});

test('medicina: cura un órgano propio', async ({ page }) => {
  await abrir(page, 'mano=42,10,60');
  await carta(page, 'Medicina verde').tap();
  await boton(page, 'Estómago, infectado, de tu cuerpo').tap();
  await expect(barra(page)).toContainText('Curas tu estómago.');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([5]);
});

test('Mano larga: se lleva un órgano de otro color', async ({ page }) => {
  await abrir(page, 'mano=60,10,29');
  await carta(page, 'Mano larga').tap();
  await expect(boton(page, /Corazón.*de /)).toHaveCount(0);
  await boton(page, 'Cerebro, libre, de Ana').tap();
  await expect(barra(page)).toContainText('Te llevas el cerebro de Ana.');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j0')).toContainEqual([10]);
});

test('Intercambio: primero uno y luego solo sus parejas', async ({ page }) => {
  await abrir(page, 'mano=63,10,29');
  await carta(page, 'Intercambio').tap();
  const todos = await objetivos(page).count();
  await boton(page, 'Cerebro, libre, de Ana').tap();
  await expect(page.getByRole('heading', { name: /por cuál se cambia el cerebro/ })).toBeVisible();
  expect(await objetivos(page).count()).toBeLessThan(todos);
  await captura(page, '03-intercambio-pareja');
  await boton(page, 'Estómago, libre, de Beto').tap();
  await expect(barra(page)).toContainText('El cerebro de Ana pasa a Beto y el estómago de Beto pasa a Ana.');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j2')).toContainEqual([10]);
  expect(await cuerpoDe(page, 'j1')).toContainEqual([6]);
});

test('Cambiazo: se elige un rival y cambian los cuerpos enteros', async ({ page }) => {
  await abrir(page, 'mano=67,10,29');
  await carta(page, 'Cambiazo').tap();
  await expect(objetivos(page)).toHaveCount(5);
  await boton(page, /^Caro:/).tap();
  await expect(barra(page)).toContainText('tú quedas con 2 sanos y Caro con 1');
  await captura(page, '04-cambiazo');
  await boton(page, 'Confirmar').tap();
  expect(await cuerpoDe(page, 'j0')).toEqual([[11, 46, 47], [2]]);
});

test('Estornudo: viene propuesto y se puede cambiar antes de confirmar', async ({ page }) => {
  await abrir(page, 'mano=58,10,29');
  await carta(page, 'Estornudo').tap();
  const listas = page.getByRole('combobox');
  await expect(listas).toHaveCount(2);
  await expect(boton(page, 'Confirmar')).toBeEnabled();
  const verde = listas.first();
  const otro = await verde.locator('option:not([disabled])').evaluateAll(
    (opciones, actual) => opciones.map((o) => (o as HTMLOptionElement).value).find((v) => v && v !== actual)!,
    await verde.inputValue(),
  );
  await verde.selectOption(otro);
  await expect(verde).toHaveValue(otro);
  await captura(page, '05-estornudo-reparto');
  await boton(page, 'Confirmar').tap();
  const [accion] = await enviados(page);
  expect(accion).toMatchObject({ tipo: 'jugar', carta: 58 });
  // Sale el reparto cambiado, no el que venía propuesto.
  const { reparto } = (accion as unknown as { objetivo: { reparto: [number, number][] } }).objetivo;
  expect(reparto.map(([, organo]) => organo)).toContain(Number(otro));
  expect((await cuerpoDe(page, 'j0')).filter((pila) => pila.length > 1)).toHaveLength(0);
});

test('¡Suelten todo!: dice a quién afecta, vuelve a ser mi turno y un doble toque no repite', async ({ page }) => {
  await abrir(page, 'mano=66,10,29');
  await carta(page, '¡Suelten todo!').tap();
  await expect(barra(page)).toContainText('Los demás pierden sus cartas y el turno. Vuelves a jugar tú.');
  await captura(page, '06-suelten-todo');
  await boton(page, 'Confirmar').dblclick();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Tu turno!');
  expect(await enviados(page)).toHaveLength(1);
  await expect(page.locator('[aria-label="Tu mano"] [aria-pressed="true"]')).toHaveCount(0);
});

test('doble toque al confirmar: una sola jugada', async ({ page }) => {
  await abrir(page, 'mano=10,29,60');
  await carta(page, 'Cerebro').tap();
  await boton(page, 'Confirmar').dblclick();
  expect(await enviados(page)).toHaveLength(1);
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
});

test('sin jugada posible: explica por qué y ofrece descartarla, con confirmación', async ({ page }) => {
  await abrir(page, 'mano=3,10,29');
  await carta(page, 'Corazón').tap();
  await expect(barra(page)).toContainText('Ahora no se puede: Ya tienes un corazón.');
  await captura(page, '07-sin-jugada');
  await boton(page, 'Descartar esta').tap();
  // El segundo toque de un doble toque cae en el botón nuevo y no descarta nada.
  await boton(page, 'Descartar 1 carta').tap();
  expect(await enviados(page)).toHaveLength(0);
  await page.waitForTimeout(600);
  await boton(page, 'Descartar 1 carta').tap();
  expect(await enviados(page)).toMatchObject([{ tipo: 'descartar', cartas: [3] }]);
});

test('descartar varias: se ve cuántas y se confirma una vez', async ({ page }) => {
  await abrir(page);
  await boton(page, 'Descartar…').tap();
  await expect(boton(page, 'Marca alguna')).toBeDisabled();
  await carta(page, 'Bicho azul').tap();
  await carta(page, 'Mano larga').tap();
  await captura(page, '08-descartar');
  await boton(page, 'Descartar 2 cartas').tap();
  expect(await enviados(page)).toMatchObject([{ tipo: 'descartar', cartas: [29, 60] }]);
});

test('fuera de turno: se pueden mirar las cartas, pero no jugar', async ({ page }) => {
  await abrir(page, 'turno=j1');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Ana');
  await expect(boton(page, 'Descartar…')).toHaveCount(0);
  await captura(page, '09-turno-ajeno');
  await carta(page, 'Bicho azul').tap();
  await expect(barra(page)).toContainText('Podrás jugarla en tu turno.');
  await expect(boton(page, 'Confirmar')).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Los demás' })).toBeVisible();
});

test('cambia el turno: la selección se borra; un rechazo se explica', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').tap();
  await page.evaluate(() => banco.hacer({ tipo: 'expulsar', jugadorId: 'j3' }));
  await expect(page.getByRole('heading', { name: /Bicho azul: elige/ })).toBeVisible();
  await boton(page, 'Cerebro, libre, de Ana').tap();
  await page.evaluate(() => (banco.negar = true));
  await boton(page, 'Confirmar').tap();
  await expect(page.getByRole('alert')).toContainText('Esa jugada ya no se puede hacer.');
  await page.waitForTimeout(600);
  await carta(page, 'Cerebro').tap();
  await expect(boton(page, 'Confirmar')).toBeEnabled();
  // Sale quien está en turno anterior: cambia el número de turno.
  await page.evaluate(() => {
    const t = banco.estado!.partida!.turno!;
    banco.hacer({ tipo: 'descartar', jugadorId: 'j0', turnoId: t.id, cartas: [60 as never] });
  });
  await expect(page.locator('[aria-label="Tu mano"] [aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('Turno de Ana');
});

test('detalle de un rival y registro, a un toque', async ({ page }) => {
  await abrir(page);
  await boton(page, /^Caro 3 c/).tap();
  await expect(page.getByRole('dialog', { name: 'Caro' })).toContainText('Cerebro, inmunizado');
  await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toBeVisible();
  await captura(page, '10-detalle-rival');
  await boton(page, 'Cerrar').tap();
  await boton(page, /^Última jugada: Ana infectó el corazón de Beto/).tap();
  await expect(page.getByRole('dialog', { name: 'Lo que ha pasado' })).toContainText('Empieza Ana');
});

/** Lo imprescindible, entero dentro de la pantalla y sin desplazarla. */
async function cabeTodo(page: Page, sinDesplazarCentro = true) {
  const { width, height } = page.viewportSize()!;
  for (const parte of [
    page.getByRole('heading', { level: 1 }),
    page.getByRole('timer'),
    page.locator('#mi-cuerpo + ul'),
    page.getByRole('list', { name: 'Tu mano' }),
    boton(page, 'Descartar…'),
  ]) {
    const caja = (await parte.boundingBox())!;
    expect(caja.x, `${parte}`).toBeGreaterThanOrEqual(0);
    expect(caja.y, `${parte}`).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width, `${parte}`).toBeLessThanOrEqual(width);
    expect(caja.y + caja.height, `${parte}`).toBeLessThanOrEqual(height);
  }
  const sobra = await page.evaluate(() => ({
    ancho: document.documentElement.scrollWidth - innerWidth,
    alto: document.documentElement.scrollHeight - innerHeight,
    centro: ((c) => c.scrollHeight - c.clientHeight)(document.querySelector('[class*="_centro_"]')!),
  }));
  expect(sobra.ancho).toBeLessThanOrEqual(0);
  expect(sobra.alto).toBeLessThanOrEqual(0);
  if (sinDesplazarCentro) expect(sobra.centro, 'los cinco rivales se ven sin desplazar').toBeLessThanOrEqual(0);
}

/** Todo botón visible se puede tocar: 44 px o más. */
async function tocables(page: Page) {
  const chicos = await page.locator('button, select').evaluateAll((botones) =>
    botones
      .map((b) => ({ nombre: b.getAttribute('aria-label') ?? b.textContent, ...b.getBoundingClientRect().toJSON() }))
      .filter((c) => c.width > 0 && (c.width < 43.5 || c.height < 43.5)),
  );
  expect(chicos).toEqual([]);
}

test('360 × 640 con 6 jugadores: cabe todo', async ({ page }) => {
  await abrir(page);
  await cabeTodo(page);
  await tocables(page);
});

for (const [nombre, width, height, entero] of [
  ['11-320px-nombres-anchos', 320, 640, true],
  ['12-320x568', 320, 568, false],
  ['13-echado-640x360', 640, 360, false],
  ['14-echado-800x360', 800, 360, false],
] as const) {
  test(`cabe en ${width} × ${height} con nombres de 16 caracteres`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await abrir(page, 'anchos');
    await captura(page, nombre);
    await cabeTodo(page, entero);
    await tocables(page);
  });
}

test('al elegir, la lista gana alto, el título se queda y se nota que sigue', async ({ page }) => {
  await abrir(page, 'mano=63,10,29');
  await carta(page, 'Intercambio').tap();
  const centro = page.locator('[class*="_centro_"]');
  expect((await centro.boundingBox())!.height).toBeGreaterThanOrEqual(280);
  await expect(page.getByText('Hay más abajo')).toBeVisible();
  await captura(page, '18-lista-larga');
  await centro.evaluate((c) => (c.scrollTop = c.scrollHeight));
  await expect(page.getByText('Hay más abajo')).toHaveCount(0);
  const titulo = (await page.getByRole('heading', { name: /elige el primer/ }).boundingBox())!;
  expect(titulo.y).toBeGreaterThanOrEqual((await centro.boundingBox())!.y - 1);
  await captura(page, '19-lista-al-final');
  for (const parte of [page.locator('#mi-cuerpo + ul'), page.getByRole('list', { name: 'Tu mano' }), boton(page, 'Elige arriba')]) {
    const caja = (await parte.boundingBox())!;
    expect(caja.y + caja.height).toBeLessThanOrEqual(640);
  }
  await tocables(page);
});

test('pantalla alta sin órganos: los rivales se reparten el alto', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await abrir(page, 'vacios&mano=10,29,60');
  await captura(page, '20-alta-390x780');
  await cabeTodo(page);
});

test('2 jugadores, sin límite de tiempo', async ({ page }) => {
  await abrir(page, 'jugadores=2&sinlimite');
  await expect(page.getByText('sin límite')).toBeVisible();
  await captura(page, '15-dos-jugadores');
});

test('a 10 segundos avisa una vez', async ({ page }) => {
  await abrir(page, 'pasado=51000');
  await expect(page.getByRole('timer')).toHaveText('0:09');
  await expect(page.getByRole('status')).toHaveText('Quedan 10 segundos.');
});

test('solo con teclado: elegir, cancelar y jugar; el foco va y vuelve', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').focus();
  await page.keyboard.press('Enter');
  await expect(boton(page, 'Cerebro, libre, de Ana')).toBeFocused();
  await captura(page, '16-teclado-foco');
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

for (const [caso, parametros, preparar] of [
  ['partida', '', null],
  ['objetivos', 'mano=29,10,60', 'Bicho azul'],
  ['estornudo', 'mano=58,10,29', 'Estornudo'],
  ['turno ajeno', 'turno=j1', null],
] as const) {
  test(`accesibilidad sin faltas: ${caso}`, async ({ page }) => {
    await abrir(page, parametros);
    if (preparar) await carta(page, preparar).tap();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('en grises se distingue por forma y texto', async ({ page }) => {
  await abrir(page);
  await page.addStyleTag({ content: 'html { filter: grayscale(1) }' });
  await captura(page, '17-grises');
});

test('con «reducir movimiento» no queda ninguna animación', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await abrir(page, 'pasado=55000');
  const animados = await page.locator('*').evaluateAll((todos) => todos.filter((e) => getComputedStyle(e).animationName !== 'none').length);
  expect(animados).toBe(0);
});

// --- Tablero, final, efectos y sonido ---

const CAPTURAS_TABLERO = process.env.CAPTURAS_TABLERO ?? 'node_modules/.cache/bichos-capturas';
const foto = (page: Page, nombre: string) => page.screenshot({ path: `${CAPTURAS_TABLERO}/${nombre}.png` });

async function mirar(page: Page, parametros: string) {
  await page.goto(`tests/bichos/banco.html?${parametros}`);
  await expect(page.getByRole('list', { name: 'Cuerpos' })).toBeVisible();
}

/** En tablet y PC no se desplaza nada, y ningún cuerpo ni órgano se sale de su sitio. */
async function sinDesplazar(page: Page) {
  const sobra = await page.evaluate(() => ({
    ancho: document.documentElement.scrollWidth - innerWidth,
    alto: document.documentElement.scrollHeight - innerHeight,
    organos: [...document.querySelectorAll('ul[aria-label^="Cuerpo de"] li')].filter((li) => {
      const [a, b] = [li.getBoundingClientRect(), li.closest('ul[aria-label="Cuerpos"] > li')!.getBoundingClientRect()];
      return a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1;
    }).length,
  }));
  expect(sobra).toEqual({ ancho: 0, alto: 0, organos: 0 });
}

for (const [ancho, alto] of [
  [1366, 768],
  [1024, 768],
  [768, 1024],
] as const) {
  for (const [jugadores, parametros] of [
    [2, 'jugadores=2'],
    [3, 'jugadores=3'],
    [4, 'jugadores=4&anchos'],
    [5, 'jugadores=5'],
    [6, 'anchos'],
  ] as const) {
    test(`tablero ${ancho} × ${alto} con ${jugadores}: todo a la vista y ninguna mano`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await mirar(page, `vista=tablero&${parametros}`);
      await sinDesplazar(page);
      await expect(page.getByRole('list', { name: 'Tu mano' })).toHaveCount(0);
      await expect(page.getByRole('timer')).toBeVisible();
      await tocables(page);
      await foto(page, `tablero-${ancho}x${alto}-${jugadores}`);
    });
  }
}

test('tablero en 360 px: apilado, sin desbordar a lo ancho', async ({ page }) => {
  await mirar(page, 'vista=mira&anchos');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await tocables(page);
  await page.screenshot({ path: `${CAPTURAS_TABLERO}/mira-360-apilado.png`, fullPage: true });
});

test('menú «Sala»: QR, reglas, expulsar con confirmación y cerrar', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await mirar(page, 'vista=tablero');
  await boton(page, 'Sala').tap();
  const menu = page.getByRole('dialog', { name: 'Sala ABCDEF' });
  await expect(menu.getByTestId('qr')).toBeVisible();
  await expect(menu).toContainText('Aquí van las reglas.');
  await foto(page, 'tablero-menu-sala');
  await boton(page, 'Expulsar a Caro').tap();
  await page.waitForTimeout(600);
  await boton(page, 'Sí').tap();
  await expect(menu).not.toContainText('Caro');
  await boton(page, 'Cerrar sala').tap();
  await page.waitForTimeout(600);
  await boton(page, 'Sí').tap();
  expect(await page.evaluate(() => banco.pedidos)).toEqual(['salir']);
});

test('quien creó la sala y juega puede expulsar desde su menú, también a quien llegó tarde', async ({ page }) => {
  await abrir(page, 'jugadores=5');
  await page.evaluate(() => banco.hacer({ tipo: 'unir', jugadorId: 'tarde', apodo: 'Nico' }));
  await boton(page, 'Menú').tap();
  const menu = page.getByRole('dialog', { name: 'Sala ABCDEF' });
  await expect(menu.getByRole('list', { name: 'Personas en la sala' }).getByRole('listitem')).toHaveCount(5);
  await tocables(page);
  await foto(page, 'menu-partida-anfitrion');
  await boton(page, 'Expulsar a Nico').tap();
  await page.waitForTimeout(600);
  await boton(page, 'Sí').tap();
  await expect(menu).not.toContainText('Nico');
});

test('quien mira: se sienta con su apodo y juega desde la próxima', async ({ page }) => {
  await mirar(page, 'vista=mira&jugadores=5');
  await expect(boton(page, 'Sala')).toHaveCount(0);
  await boton(page, 'Sentarme').tap();
  await expect(page.getByRole('dialog')).toContainText('jugarás desde la próxima');
  await boton(page, 'Ocupar un asiento').tap();
  await expect(page.getByRole('alert')).toContainText('Escribe un apodo');
  await page.getByLabel('Tu apodo').fill('Nico');
  await page.waitForTimeout(600);
  await boton(page, 'Ocupar un asiento').tap();
  expect(await page.evaluate(() => banco.pedidos)).toEqual(['sentarse Nico']);
  await expect(page.getByText('Juegas desde la próxima partida.')).toBeVisible();
  await expect(boton(page, 'Sentarme')).toHaveCount(0);
  await expect(boton(page, 'Salir')).toBeVisible();
});

test('sin cupo o con la entrada cerrada no se ofrece sentarse; quien llegó tarde lo lee', async ({ page }) => {
  await mirar(page, 'vista=mira');
  await expect(boton(page, 'Sentarme')).toHaveCount(0);
  await mirar(page, 'vista=mira&jugadores=3&cerrada');
  await expect(boton(page, 'Sentarme')).toHaveCount(0);
  await mirar(page, 'vista=tarde&jugadores=3');
  await expect(page.getByText('Juegas desde la próxima partida.')).toBeVisible();
  await foto(page, 'llego-tarde-360');
});

for (const [nombre, ancho, alto, parametros] of [
  ['final-gana-ana-1366', 1366, 768, 'vista=tablero&final=j1'],
  ['final-ganaste-360', 360, 640, 'final=j0'],
  ['final-nombres-anchos-768', 768, 1024, 'vista=tablero&final=j1&anchos'],
] as const) {
  test(`final: ${nombre}`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: alto });
    await mirar(page, parametros);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      parametros.includes('j0') ? '¡Ganaste!' : parametros.includes('anchos') ? '¡Gana MMMMMMMMMMMMMMMM!' : '¡Gana Ana!',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
    if (ancho >= 600) await sinDesplazar(page);
    await tocables(page);
    await foto(page, nombre);
  });
}

test('final: otra partida reparte de nuevo; el resto espera al anfitrión', async ({ page }) => {
  await mirar(page, 'final=j1');
  await boton(page, 'Jugar otra partida').tap();
  expect(await page.evaluate(() => banco.pedidos)).toEqual(['iniciar']);
  await expect(page.getByRole('list', { name: 'Tu mano' }).getByRole('button')).toHaveCount(3);

  await mirar(page, 'final=j1&vista=mira&jugadores=4');
  await expect(page.getByText('Esperando a que Fito empiece otra partida.')).toBeVisible();
  await expect(boton(page, 'Jugar otra partida')).toHaveCount(0);
  await expect(boton(page, 'Sentarme')).toBeVisible();
});

test('final: quien ganó ya salió y su nombre sigue', async ({ page }) => {
  await mirar(page, 'final=j1&salio&vista=tablero');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Gana Ana!');
});

/**
 * El navegador puede avisar al observador de tamaño cuando el elemento ya se quitó y React aún no limpió.
 * Es una carrera: aquí se fuerza, avisando en cuanto el elemento sale del documento.
 */
const avisarAlQuitar = (page: Page) =>
  page.addInitScript(() => {
    const Real = window.ResizeObserver;
    window.ResizeObserver = class extends Real {
      #vivo = true;
      constructor(private avisar: ResizeObserverCallback) {
        super(avisar);
      }
      override observe(elemento: Element) {
        super.observe(elemento);
        new MutationObserver((_, mirilla) => {
          if (elemento.isConnected) return;
          mirilla.disconnect();
          if (this.#vivo) this.avisar([], this);
        }).observe(document, { childList: true, subtree: true });
      }
      override disconnect() {
        this.#vivo = false;
        super.disconnect();
      }
    };
  });

// Al pasar al final, la partida se desmonta con la lista de objetivos abierta.
for (const [caso, mano, nombre, objetivo] of [
  ['Mano larga', 'mano=60,11,29', 'Mano larga', 'Órgano multicolor, libre, de Eli'],
  ['una cura', 'mano=42,11,29', 'Medicina verde', 'Estómago, infectado, de tu cuerpo'],
] as const) {
  test(`la carta ganadora (${caso}), desde la lista abierta: se ve el final sin errores`, async ({ page }) => {
    // La cura de la medicina completa el cuarto sano; la Mano larga lo trae de Eli. La respuesta llega tarde, como por la red.
    await avisarAlQuitar(page);
    await abrir(page, `casi&lento&${mano}`);
    await carta(page, nombre).tap();
    await boton(page, objetivo).tap();
    await expect(barra(page)).toContainText('¡Con esto ganas!');
    await boton(page, 'Confirmar').tap();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Ganaste!');
  });
}

test('gana otra persona mientras miro mis cartas: paso al final sin errores', async ({ page }) => {
  await avisarAlQuitar(page);
  await abrir(page, 'turno=j1');
  await page.evaluate(() => {
    banco.estado!.partida!.puestos[1]!.cuerpo = [[10], [6], [16]] as never;
    banco.estado!.privado.manos['j1']![0] = 0 as never;
    banco.hacer({ tipo: 'jugar', jugadorId: 'j1', turnoId: 100, carta: 0 as never });
  });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('¡Gana Ana!');
});

test('quién cambió qué: el órgano lleva el nombre un momento y no se repite al volver a entrar', async ({ page }) => {
  await abrir(page, 'turno=j1');
  await expect(page.locator('[data-efecto]')).toHaveCount(0);
  await page.evaluate(() => banco.hacer({ tipo: 'jugar', jugadorId: 'j1', turnoId: 100, carta: 22 as never, objetivo: { organo: 0 as never } }));
  const marca = page.locator('#mi-cuerpo + ul [data-efecto="sacude"]');
  await expect(marca).toHaveText('Ana');
  await foto(page, 'efecto-celular-ana-infecta');
  await expect(marca).toHaveCount(0, { timeout: 5_000 });
  await page.reload();
  await expect(page.getByRole('list', { name: 'Tu mano' })).toBeVisible();
  await expect(page.locator('[data-efecto]')).toHaveCount(0);
});

test('efectos en el tablero: tratamiento, cuerpos enteros y movimiento reducido', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const cambiazo = () =>
    page.evaluate(() => {
      banco.estado!.privado.manos['j1']![0] = 67 as never;
      banco.hacer({ tipo: 'jugar', jugadorId: 'j1', turnoId: 100, carta: 67 as never, objetivo: { jugador: 'j2' } });
    });
  await mirar(page, 'vista=tablero&turno=j1');
  await cambiazo();
  await expect(page.locator('[data-efecto="cuerpo"]')).toHaveCount(2);
  await expect(page.locator('[class*="_tratamiento_"][aria-hidden]')).toHaveText('Cambiazo');
  await foto(page, 'efecto-tablero-cambiazo');
  await expect(page.locator('[data-efecto]')).toHaveCount(0, { timeout: 5_000 });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await mirar(page, 'vista=tablero&turno=j1');
  await cambiazo();
  await expect(page.locator('[data-efecto="cuerpo"]')).toHaveCount(2);
  const animados = await page.locator('*').evaluateAll((todos) => todos.filter((e) => getComputedStyle(e).animationName !== 'none').length);
  expect(animados).toBe(0);
});

test('silencio: en las dos pantallas y se recuerda', async ({ page }) => {
  await abrir(page);
  // En un celular angosto está en el menú: en la cabecera recortaba el título.
  await page.getByRole('button', { name: /^Menú/ }).tap();
  await boton(page, 'Silenciar').tap();
  await mirar(page, 'vista=tablero');
  await expect(boton(page, 'Activar el sonido')).toBeVisible();
});

test('a 320 px el botón de silencio no recorta «¡Tu turno!»', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await abrir(page);
  const sobra = () => page.getByRole('heading', { level: 1 }).evaluate((h) => h.scrollWidth - h.clientWidth);
  expect(await sobra()).toBeLessThanOrEqual(0);
  await foto(page, 'celular-320-cabecera');
  // Verdana es tan ancha como la letra de Linux y de algunos Android.
  await page.addStyleTag({ content: 'body, button { font-family: Verdana, sans-serif !important }' });
  expect(await sobra()).toBeLessThanOrEqual(0);
});

for (const [caso, parametros] of [
  ['tablero', 'vista=tablero'],
  ['mira apilado', 'vista=mira&jugadores=4'],
  ['final', 'final=j1'],
] as const) {
  test(`accesibilidad sin faltas: ${caso}`, async ({ page }) => {
    await mirar(page, parametros);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

// --- Portada, desconexión, cancelar y efectos ---

test('la portada muestra cada juego, cada uno con su dirección y su rango (CB1)', async ({ page }) => {
  await page.goto('./');
  for (const [nombre, ruta, rango] of [
    ['¡Zas!', './zas/', '2 a 8 jugadores'],
    ['BICHOS', './bichos/', '2 a 6 jugadores'],
    ['BINGO', './bingo/', '2 a 20 jugadores'],
  ] as const) {
    const tarjeta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: nombre }) });
    await expect(tarjeta).toContainText(rango);
    await expect(tarjeta.getByRole('link', { name: `Jugar a ${nombre}` })).toHaveAttribute('href', ruta);
  }
});

test('se ve quién está desconectado, en el celular y en el tablero (CB7)', async ({ page }) => {
  // En el banco, Dani está sin conexión.
  await abrir(page);
  await expect(boton(page, /^Dani sin señal/)).toBeVisible();
  await expect(boton(page, /^Caro 3 c/)).toBeVisible();
  await page.setViewportSize({ width: 1024, height: 768 });
  await mirar(page, 'vista=tablero');
  const puesto = (nombre: string) => page.getByRole('heading', { level: 2, name: new RegExp(nombre) });
  await expect(puesto('Dani')).toContainText('sin señal');
  await expect(puesto('Caro')).toContainText('3 cartas');
});

test('cancelar no envía nada y deja elegir otra vez (CB27)', async ({ page }) => {
  await abrir(page, 'mano=29,10,60');
  await carta(page, 'Bicho azul').tap();
  await boton(page, 'Cerebro, libre, de Ana').tap();
  await boton(page, 'Cancelar').tap();
  await expect(page.locator('[data-carta][aria-pressed="true"]')).toHaveCount(0);
  await expect(boton(page, 'Confirmar')).toHaveCount(0);
  expect(await enviados(page)).toHaveLength(0);
});

test('mientras anima: no tapa turno, tiempo ni mano, no bloquea toques ni alarga el turno (CB34)', async ({ page }) => {
  await abrir(page, 'turno=j1');
  await page.evaluate(() => {
    banco.estado!.privado.manos['j1']![0] = 67 as never;
    banco.hacer({ tipo: 'jugar', jugadorId: 'j1', turnoId: 100, carta: 67 as never, objetivo: { jugador: 'j0' } });
  });
  await expect(page.locator('[data-efecto]').first()).toBeAttached();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Turno de Beto');

  // Se mide cada cuadro mientras dura, con las transformaciones de la animación incluidas.
  const { cuadros, tapados } = await page.evaluate(async () => {
    const protegidos = [document.querySelector('h1'), document.querySelector('[role="timer"]'), document.querySelector('[aria-label="Tu mano"]')];
    let cuadros = 0;
    const tapados = new Set<string>();
    for (const fin = performance.now() + 1_500; performance.now() < fin; await new Promise(requestAnimationFrame)) {
      const efectos = document.querySelectorAll('[data-efecto], [class*="_tratamiento_"][aria-hidden]');
      if (efectos.length) cuadros++;
      for (const efecto of efectos) {
        const a = efecto.getBoundingClientRect();
        for (const parte of protegidos) {
          const b = parte!.getBoundingClientRect();
          const cruzan = a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
          if (cruzan) tapados.add(`${efecto.className} sobre ${parte!.tagName}`);
        }
      }
    }
    return { cuadros, tapados: [...tapados] };
  });
  expect(cuadros).toBeGreaterThan(5);
  expect(tapados).toEqual([]);

  await page.evaluate(() => {
    banco.estado!.privado.manos['j2']![0] = 67 as never;
    const { id } = banco.estado!.partida!.turno!;
    banco.hacer({ tipo: 'jugar', jugadorId: 'j2', turnoId: id, carta: 67 as never, objetivo: { jugador: 'j0' } });
  });
  await expect(page.locator('[data-efecto]').first()).toBeAttached();
  await page.locator('[data-carta]').first().tap({ timeout: 1_000 });
  await expect(page.locator('[data-carta]').first()).toHaveAttribute('aria-pressed', 'true');
});

// --- La distribución del celular: sin huecos, nada recortado y órganos que se ven ---

/** Ancho mínimo del órgano ajeno según cuántos rivales hay. */
const MINIMOS = [56, 44, 38, 28, 28];

/** Lo que está mal en la pantalla: huecos entre zonas, cosas fuera de su sitio u órganos chicos. */
const revisar = (page: Page, minimo: number) =>
  page.evaluate((minimo) => {
    const mal: string[] = [];
    const caja = (e: Element) => e.getBoundingClientRect();
    const partes: [string, string][] = [
      ['cabecera', 'header'],
      ['rivales', '[aria-label="Los demás"]'],
      ['mesa', '[data-ancla="franja"]'],
      ['mi cuerpo', 'section[aria-labelledby="mi-cuerpo"]'],
      ['mano', '[aria-label="Tu mano"]'],
      ['acción', '[class*="_barra_"]'],
    ];
    let abajo = 0;
    for (const [nombre, selector] of partes) {
      const c = caja(document.querySelector(selector)!);
      const hueco = c.top - abajo;
      if (hueco > 48 || hueco < -1) mal.push(`hueco de ${Math.round(hueco)} antes de ${nombre}`);
      abajo = c.bottom;
    }
    if (innerHeight - abajo > 48) mal.push(`hueco de ${Math.round(innerHeight - abajo)} al final`);

    const dentro = (selector: string, contenedor: (e: Element) => Element | null) => {
      for (const e of document.querySelectorAll(selector)) {
        const [a, b] = [caja(e), contenedor(e) ? caja(contenedor(e)!) : new DOMRect(0, 0, innerWidth, innerHeight)];
        if (a.left < b.left - 1 || a.right > b.right + 1 || a.top < b.top - 1 || a.bottom > b.bottom + 1) mal.push(`se sale: ${selector}`);
      }
    };
    dentro('[data-carta]', () => null);
    dentro('[aria-label="Los demás"] li [data-ancla^="organo:"]', (e) => e.closest('li'));
    dentro('[aria-label="Los demás"] li button > span:not(.oculto)', (e) => e.closest('li'));
    dentro('[data-ancla="franja"] figure', (e) => e.parentElement);
    dentro('[data-ancla="franja"] button > span', (e) => e.closest('[data-ancla="franja"]'));
    dentro('#mi-cuerpo + ul li', () => null);
    dentro('#mi-cuerpo > span', (e) => e.parentElement);
    for (const e of document.querySelectorAll('h1, [class*="_barra_"]')) {
      if (e.scrollWidth > e.clientWidth || (e.tagName !== 'H1' && e.scrollHeight > e.clientHeight)) mal.push(`recortado: ${e.tagName}`);
    }

    // Dentro de cada panel tampoco queda un vacío grande.
    for (const panel of document.querySelectorAll('[aria-label="Los demás"] > li')) {
      let fin = caja(panel).top;
      for (const parte of panel.querySelectorAll('button > span:not(.oculto)')) {
        const hijo = parte.matches('[data-zona]') ? parte.firstElementChild! : parte;
        const c = caja(hijo);
        if (getComputedStyle(parte).position === 'absolute') continue;
        if (c.top - fin > 80) mal.push(`vacío de ${Math.round(c.top - fin)} en un panel`);
        fin = Math.max(fin, c.bottom);
      }
      if (caja(panel).bottom - fin > 80) mal.push(`vacío de ${Math.round(caja(panel).bottom - fin)} al pie de un panel`);
    }

    for (const organo of document.querySelectorAll('[aria-label="Los demás"] [data-ancla^="organo:"]')) {
      if (caja(organo).width < minimo - 0.5) mal.push(`órgano de ${caja(organo).width}px`);
    }
    const centro = document.querySelector('[class*="_centro_"]')!;
    if (centro.scrollHeight - centro.clientHeight > 1) mal.push('los rivales no caben');
    if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight) mal.push('la página se desplaza');
    return mal;
  }, minimo);

for (const [width, height] of [
  [360, 640],
  [390, 780],
  [412, 915],
  [430, 932],
] as const) {
  for (const n of [2, 3, 4, 6]) {
    test(`${width} × ${height} con ${n} jugadores: sin huecos, nada recortado y órganos visibles`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      const minimo = MINIMOS[n - 2]!;
      const largo = n < 6 ? '&cinco&anchos' : '&anchos';
      // Verdana es la letra de algunos Android; separada, mide como la de Linux (DejaVu), con holgura.
      const verdana = 'body, button { font-family: Verdana, sans-serif !important }';
      for (const [extra, letra] of [
        ['', ''],
        [largo, verdana],
        [largo, `${verdana} body, button { letter-spacing: 0.045em } #mi-cuerpo { letter-spacing: 0.125em }`],
      ] as const) {
        await abrir(page, `jugadores=${n}${extra}`);
        if (letra) await page.addStyleTag({ content: letra });
        await expect.poll(() => revisar(page, minimo), { message: extra + letra }).toEqual([]);
        await tocables(page);
      }
    });
  }
}

for (const [width, height] of [[320, 568], [360, 640], [390, 780], [430, 932], [740, 360]] as const) {
  test(`al elegir en ${width}x${height}, ningún dibujo se monta sobre otro ni se corta, tampoco con cinco órganos`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [mano, carta] of [['29,10,60', 29], ['46,10,29', 46], ['63,11,29', 63], ['67,10,29', 67], ['58,10,29', 58]] as const) {
      await abrir(page, `cinco&anchos&mano=${mano}`);
      await page.addStyleTag({ content: 'body, button { font-family: Verdana, sans-serif !important; letter-spacing: 0.045em }' });
      await page.locator(`[data-carta="${carta}"]`).tap();
      const lista = page.locator('section[aria-labelledby="objetivos"]');
      await expect(lista).toBeVisible();
      const mal = await lista.evaluate((s) => {
        const mal: string[] = [];
        const marco = s.parentElement!.getBoundingClientRect();
        for (const e of s.querySelectorAll('h2, p, button, [role="group"]')) {
          const c = e.getBoundingClientRect();
          const nombre = (e.getAttribute('aria-label') ?? e.textContent!).slice(0, 30);
          if (c.left < marco.left - 1 || c.right > marco.right + 1) mal.push(`se sale: ${nombre}`);
          if (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) mal.push(`recorta: ${nombre}`);
          if (e.tagName === 'BUTTON' && c.height < 44) mal.push(`bajo: ${nombre}`);
        }
        return mal;
      });
      expect(mal, `${width} × ${height}, carta ${carta}`).toEqual([]);
    }
  });
}

test('en reposo no queda ninguna animación permanente y los gestos son cortos', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Element.prototype.animate;
    Object.assign(window, { gestos: [] as number[] });
    Element.prototype.animate = function (cuadros, opciones) {
      const a = real.call(this, cuadros, opciones);
      if (this.closest('[data-organo]')) (window as unknown as { gestos: number[] }).gestos.push(Number(a.effect!.getComputedTiming().endTime));
      return a;
    };
  });
  await abrir(page);
  const gestos = () => page.evaluate(() => (window as unknown as { gestos: number[] }).gestos);
  const permanentes = () =>
    page.evaluate(() => document.getAnimations().filter((a) => a.effect!.getComputedTiming().iterations === Infinity).length);
  expect(await permanentes()).toBe(0);
  // Los personajes hacen algo cada pocos segundos; los parpadeos no son animaciones y no se anotan.
  await expect.poll(async () => (await gestos()).length, { timeout: 60_000 }).toBeGreaterThan(0);
  expect(Math.max(...(await gestos()))).toBeLessThanOrEqual(1000);
  expect(await permanentes()).toBe(0);
  await expect.poll(() => page.evaluate(() => document.getAnimations().length), { timeout: 20_000 }).toBe(0);
});

test('la carta jugada y «¡Tu turno!» no tapan el turno, el tiempo ni la mano (CB34)', async ({ page }) => {
  await abrir(page, 'turno=j5');
  // Con todo detenido se recorre la animación a saltos: no depende de la velocidad del equipo.
  await page.evaluate(() => {
    const real = Element.prototype.animate;
    Element.prototype.animate = function (cuadros, opciones) {
      const a = real.call(this, cuadros, opciones);
      a.pause();
      return a;
    };
    banco.estado!.privado.manos['j5']![0] = 67 as never;
    banco.hacer({ tipo: 'jugar', jugadorId: 'j5', turnoId: 100, carta: 67 as never, objetivo: { jugador: 'j2' } });
  });
  await expect(page.locator('[data-pieza="carta"]')).toBeAttached();
  await expect(page.locator('[data-pieza="letrero"]')).toBeAttached();
  const { tapados, anchos, encima } = await page.evaluate(() => {
    const protegidos = ['h1', '[role="timer"]', '[aria-label="Tu mano"]'].map((s) => [s, document.querySelector(s)!.getBoundingClientRect()] as const);
    const tapados = new Set<string>();
    const anchos: number[] = [];
    for (let t = 0; t <= 2000; t += 50) {
      document.getAnimations().forEach((a) => (a.currentTime = t));
      for (const pieza of document.querySelectorAll('[data-pieza="carta"], [data-pieza="letrero"]')) {
        if (getComputedStyle(pieza).opacity === '0') continue;
        const a = (pieza.firstElementChild ?? pieza).getBoundingClientRect();
        if (pieza.getAttribute('data-pieza') === 'carta') anchos.push(a.width);
        for (const [nombre, b] of protegidos) {
          if (a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1) tapados.add(`${t}ms sobre ${nombre}`);
        }
      }
    }
    // Lo demás que vuela pasa por debajo del turno y de las cartas.
    const capa = Number(getComputedStyle(document.querySelector('[data-vuelo]')!.parentElement!).zIndex);
    const encima = ['header', '[aria-label="Tu mano"] li'].every((s) => Number(getComputedStyle(document.querySelector(s)!).zIndex) > capa);
    return { tapados: [...tapados], anchos, encima };
  });
  expect(tapados).toEqual([]);
  // Se lee: llega a unos 110 px.
  expect(Math.max(...anchos)).toBeGreaterThan(100);
  expect(encima).toBe(true);
  await page.locator('[data-carta]').first().tap({ timeout: 2_000 });
  await expect(page.locator('[data-carta]').first()).toHaveAttribute('aria-pressed', 'true');
});
