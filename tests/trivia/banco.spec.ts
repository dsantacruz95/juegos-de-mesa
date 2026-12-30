// Las pantallas de Trivia en el banco: reglas vistas desde la pantalla, equipos, tamaños, teclado y lector.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Banco } from './banco';

/** Con `CAPTURAS=carpeta` se guardan fotos para revisarlas a ojo. */
const foto = async (p: Page, nombre: string) => {
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${nombre}.png` });
};

const errores: string[] = [];
test.beforeEach(({ page }) => {
  errores.length = 0;
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errores.push(m.text()));
});
test.afterEach(() => expect(errores).toEqual([]));

async function abrir(page: Page, consulta = '') {
  await page.goto(`banco.html?${consulta}`);
  // Con 20 personas entrando de a una, el banco tarda.
  await expect(page.locator('h1')).toBeVisible({ timeout: 40_000 });
}
const banco = <T, A = null>(page: Page, f: (b: Banco, arg: A) => T, arg: A = null as A) =>
  page.evaluate(`(${f.toString()})(window.banco, ${JSON.stringify(arg)})`) as Promise<Awaited<T>>;
const ver = (page: Page, quien: string) => banco(page, (b, a) => b.ver(a), quien);
const boton = (donde: Page | Locator, nombre: string | RegExp) => donde.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
const titulo = (page: Page, nombre: string | RegExp) => page.getByRole('heading', { name: nombre });
const opciones = (page: Page) => page.getByRole('list', { name: 'Opciones' }).getByRole('button');
/** La opción correcta para quien se mira, tal como sale en su botón. */
const correcta = async (page: Page, quien = 'Ana') => opciones(page).filter({ hasText: await banco(page, (b, a) => b.correcta(a), quien) });
const mala = async (page: Page, quien = 'Ana') => opciones(page).filter({ hasNotText: await banco(page, (b, a) => b.correcta(a), quien) }).first();
const voz = (page: Page) => page.locator('p[role="status"].oculto');
const conFoco = (page: Page) => page.evaluate(() => document.activeElement !== document.body);
const focos = (page: Page) => page.locator('footer').getByRole('img', { name: /focos? de 3$/ });

/** Lo que está mal a la vista: cortado, fuera de la pantalla, chico para el dedo o tapado. */
function revisar(page: Page, sinBajar: boolean) {
  return page.evaluate((sinBajar) => {
    const mal: string[] = [];
    const [ancho, alto] = [document.documentElement.clientWidth, innerHeight];
    if (document.documentElement.scrollWidth > ancho) mal.push(`de lado: ${document.documentElement.scrollWidth} > ${ancho}`);
    if (sinBajar && document.documentElement.scrollHeight > alto) mal.push(`hacia abajo: ${document.documentElement.scrollHeight} > ${alto}`);
    const raiz = document.querySelector('dialog[open]') ?? document.body;
    const llamar = (e: Element) => `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}»`;
    const seVe = (e: Element) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.oculto, details:not([open]) > :not(summary)');
    for (const e of raiz.querySelectorAll<HTMLElement>('h1, h2, h3, p, button, a, strong, small, li, li b, li span')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !seVe(e)) continue;
      if (r.right > ancho + 1 || r.left < -1) mal.push(`se sale: ${llamar(e)}`);
      const estilo = getComputedStyle(e);
      if (estilo.display !== 'inline' && estilo.textOverflow !== 'ellipsis' && (e.scrollWidth > e.clientWidth + 2 || (e.matches('button') && e.scrollHeight > e.clientHeight + 2))) mal.push(`cortado: ${llamar(e)}`);
    }
    const tocables = [...raiz.querySelectorAll<HTMLElement>('button, a[href], summary')].filter(seVe);
    const cajas = tocables.map((e) => e.getBoundingClientRect());
    tocables.forEach((a, i) => {
      const x = cajas[i]!;
      if (x.height < 43.5 || x.width < 43.5) mal.push(`chico (${Math.round(x.width)}×${Math.round(x.height)}): ${llamar(a)}`);
      if (sinBajar && (x.bottom > alto + 0.5 || x.top < -0.5)) mal.push(`fuera de la vista: ${llamar(a)}`);
      cajas.slice(i + 1).forEach((y, k) => {
        if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) mal.push(`se montan: ${llamar(a)} y ${llamar(tocables[i + 1 + k]!)}`);
      });
      if (!sinBajar) return;
      const encima = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
      if (!encima || !(a === encima || a.contains(encima))) mal.push(`tapado: ${llamar(a)}`);
    });
    return mal;
  }, sinBajar);
}

async function axe(page: Page, donde: string) {
  const { violations } = await new AxeBuilder({ page }).disableRules(['region']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`), donde).toEqual([]);
}

test('crear: todo viene elegido; el tablero no pide apodo y el resumen sigue lo elegido', async ({ page }) => {
  await abrir(page, 'crear');
  for (const elegida of [/^Voy a jugar/, /^Todos contra todos/, /^Completa/, /^20 segundos/]) await expect(page.getByRole('radio', { name: elegida })).toBeChecked();
  await axe(page, 'crear');
  await page.getByRole('radio', { name: /^3 equipos/ }).check();
  await page.getByRole('radio', { name: /^Corta/ }).check();
  await page.getByRole('radio', { name: /^Esta pantalla es el tablero/ }).check();
  await expect(page.getByLabel('Tu apodo')).toHaveCount(0);
  await boton(page, 'Crear sala').click();
  const reglas = page.getByRole('region', { name: 'Reglas de esta sala' });
  for (const regla of ['3 equipos', /^Corta: 4 personajes/, '20 s por pregunta']) await expect(reglas.getByText(regla).first()).toBeVisible();
  await expect(titulo(page, 'Los equipos')).toBeVisible();
});

test('una ronda: solo gira quien tiene la ruleta, todos responden y el resultado explica qué ganó cada quien', async ({ page }) => {
  await abrir(page, 'personas=3');
  await boton(page, 'Empezar partida').click();
  await banco(page, (b) => b.vencer().then(() => b.vencer()));
  // Lo que toque primero, da igual: se vuelve a empezar con Ana.
  await abrir(page, 'personas=3');
  await banco(page, (b) => b.iniciar('Ana'));
  await expect(titulo(page, '¡Te toca girar!')).toBeVisible();
  await expect(voz(page)).toHaveText(/Te toca girar la ruleta/);
  await expect(boton(page, '¡Girar!')).toBeFocused();
  await ver(page, 'Beto');
  await expect(titulo(page, 'Gira Ana')).toBeVisible();
  await expect(boton(page, '¡Girar!')).toHaveCount(0);

  await ver(page, 'dirige');
  await boton(page, '¡Girar!').click();
  await expect(titulo(page, 'Girando…')).toBeVisible();
  await banco(page, (b) => b.parar('ciencia'));
  await expect(opciones(page)).toHaveCount(4);
  await expect(page.getByText('Ciencia', { exact: true })).toBeVisible();
  await expect(voz(page)).toHaveText(/^Pregunta 1, Ciencia\. ¿.*A: .*B: .*C: .*D: /);
  await expect(page.getByText('Con la ruleta ganas 2 focos.')).toBeVisible();

  const bien = await correcta(page);
  await bien.click();
  await expect(bien).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Respondieron 1 de 3')).toBeVisible();
  // Una respuesta individual no se cambia, y nada dice todavía si está bien.
  await (await mala(page)).dispatchEvent('click');
  await expect(bien).toHaveAttribute('aria-pressed', 'true');
  await expect(voz(page)).not.toHaveText(/Acertaste|respuesta era/);

  await banco(page, async (b) => {
    await b.responder('Beto', true);
    await b.responder('Caro', false);
  });
  await expect(page.getByText('Acertaron 2 de 3')).toBeVisible();
  await expect(page.getByText('¡Bien! 2 focos más.')).toBeVisible();
  await expect(voz(page)).toHaveText(/^Acertaste\. La respuesta era /);
  await expect(focos(page)).toHaveAccessibleName('2 focos de 3');
  await ver(page, 'Beto');
  await expect(page.getByText('¡Bien! 1 foco más.')).toBeVisible();
  await ver(page, 'Caro');
  await expect(page.getByText('Esta vez no. No pierdes nada.')).toBeVisible();
  await expect(focos(page)).toHaveAccessibleName('0 focos de 3');

  // Acertó: sigue con la ruleta.
  await ver(page, 'dirige');
  await banco(page, (b) => b.vencer());
  await expect(titulo(page, '¡Giras otra vez!')).toBeVisible();
  await expect(titulo(page, 'Pregunta 2')).toBeVisible();
  expect(await conFoco(page)).toBe(true);
});

test('con 3 focos se elige personaje, la pregunta es solo suya y al acertar se lo lleva', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    await b.iniciar('Beto');
    await b.poner('Ana', { focos: 3, personajes: ['mundo'] });
  });
  await expect(titulo(page, '¡Tienes 3 focos! ¿Por quién vas?')).toBeVisible();
  await expect(boton(page, /^Trota/)).toHaveCount(0);
  await boton(page, /^Bum/).click();
  await expect(boton(page, /^Bum/)).toHaveAttribute('aria-pressed', 'true');
  // Se puede cambiar mientras no salga la pregunta.
  await boton(page, /^Ñaupa/).click();
  await expect(boton(page, /^Ñaupa/)).toHaveAttribute('aria-pressed', 'true');
  await expect(boton(page, /^Bum/)).toHaveAttribute('aria-pressed', 'false');
  await banco(page, (b) => b.parar('deporte'));
  await expect(page.getByText('¡Vas por Ñaupa!')).toBeVisible();
  await expect(page.getByText('Si fallas, quedan 2 focos. Solo la ves tú.')).toBeVisible();
  const mia = await titulo(page, /¿/).textContent();
  await ver(page, 'Caro');
  await expect(opciones(page)).toHaveCount(4);
  expect(await titulo(page, /¿/).textContent()).not.toBe(mia);
  await ver(page, 'dirige');
  await (await correcta(page)).click();
  await banco(page, (b) => b.vencer());
  await expect(titulo(page, '¡Te llevaste a Ñaupa!')).toBeVisible();
  await expect(voz(page)).toHaveText(/Te llevaste a Ñaupa/);
  await expect(focos(page)).toHaveAccessibleName('0 focos de 3');
  await expect(page.getByText('2 de 7', { exact: true })).toBeVisible();
  await ver(page, 'Caro');
  await expect(titulo(page, '¡Ana se llevó a Ñaupa!')).toBeVisible();
});

test('la casilla de Viti: se elige directo y, si falla, conserva sus focos', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    await b.iniciar('Ana');
    await b.poner('Ana', { focos: 2 });
    await b.parar('viti');
  });
  await expect(titulo(page, '¡Casilla de Viti! ¿Por quién vas?')).toBeVisible();
  expect(await conFoco(page)).toBe(true);
  await ver(page, 'Beto');
  await expect(titulo(page, 'Ana va por un personaje')).toBeVisible();
  await ver(page, 'dirige');
  await boton(page, /^Chullito/).click();
  await expect(page.getByText('Si fallas, no pierdes tus focos.')).toBeVisible();
  await (await mala(page)).click();
  await banco(page, (b) => b.vencer());
  await expect(page.getByText('Esta vez no. Conservas tus focos.')).toBeVisible();
  await expect(focos(page)).toHaveAccessibleName('2 focos de 3');
  await ver(page, 'Beto');
  await expect(page.getByText('Casi: Ana con Chullito')).toBeVisible();
});

test('«Quita dos» borra dos malas, una vez por partida', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    await b.iniciar('Ana');
    await b.parar('mundo');
  });
  await boton(page, 'Quita dos').click();
  await expect(opciones(page).filter({ hasText: '(borrada)' })).toHaveCount(2);
  await expect(await correcta(page)).not.toContainText('(borrada)');
  await expect(boton(page, 'Quita dos: usado')).toHaveAttribute('aria-disabled', 'true');
  await opciones(page).filter({ hasText: '(borrada)' }).first().dispatchEvent('click');
  await expect(page.locator('[aria-pressed="true"][data-mia]')).toHaveCount(0);
  await ver(page, 'Beto');
  await expect(opciones(page).filter({ hasText: '(borrada)' })).toHaveCount(0);
  await ver(page, 'dirige');
  await (await correcta(page)).click();
  await banco(page, async (b) => {
    await b.vencer();
    await b.parar('arte');
  });
  await expect(boton(page, 'Quita dos: usado')).toBeVisible();
});

test('con teclado: letras o números responden, el foco no se pierde y con el menú abierto no cuentan', async ({ page }) => {
  await abrir(page);
  await banco(page, (b) => b.iniciar('Ana'));
  await page.keyboard.press('Enter');
  await expect(titulo(page, 'Girando…')).toBeVisible();
  expect(await conFoco(page)).toBe(true);
  await banco(page, (b) => b.parar('cine'));
  expect(await conFoco(page)).toBe(true);
  await boton(page, 'Menú de la sala').click();
  await page.keyboard.press('b');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('[data-mia]')).toHaveCount(0);
  await page.keyboard.press('c');
  await expect(opciones(page).nth(2)).toHaveAttribute('aria-pressed', 'true');
  await banco(page, async (b) => {
    await b.vencer();
    await b.vencer();
  });
  await banco(page, (b) => b.parar('peru'));
  await page.keyboard.press('2');
  await expect(opciones(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
});

test('una respuesta que llega tarde se desmarca y se dice por qué', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    await b.iniciar('Beto');
    await b.parar('cine');
    b.ver('Beto');
  });
  await expect(opciones(page)).toHaveCount(4);
  // Se cierra en la sala, pero la pantalla de Beto aún no lo sabe.
  await page.evaluate(() => {
    void (window as unknown as { banco: Banco }).banco.vencer();
    document.querySelector<HTMLElement>('[aria-label="Opciones"] button')!.click();
  });
  await expect(page.getByRole('alert')).toBeVisible();
});

test('por equipos: se pasa de equipo, se vota, se cambia el voto y solo lo ve el equipo', async ({ page }) => {
  await abrir(page, 'personas=5&equipos=2');
  await expect(titulo(page, /^Los Causas/)).toBeVisible();
  await boton(page, 'Pasarme aquí: La Mancha').click();
  await expect(boton(page, 'Pasarme aquí: Los Causas')).toBeVisible();
  await boton(page, 'Pasarme aquí: Los Causas').click();
  await axe(page, 'equipos');
  await banco(page, async (b) => {
    await b.iniciar('Ana');
    await b.parar('historia');
  });
  await (await mala(page)).click();
  await expect(page.getByText('Vale lo más votado: puedes cambiar hasta que cierre.')).toBeVisible();
  await (await correcta(page)).click();
  await expect(await correcta(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mia]')).toHaveCount(1);
  await ver(page, 'Caro');
  // Caro es de su equipo y ve su voto; Beto no.
  await expect((await correcta(page)).locator('[class*="votos"] > *')).toHaveCount(1);
  await ver(page, 'Beto');
  await expect(opciones(page)).toHaveCount(4);
  await expect(page.locator('[class*="votos"] > *')).toHaveCount(0);
  await expect(page.getByText('Respondieron 1 de 5')).toBeVisible();
  await banco(page, async (b) => {
    await b.vencer();
    await b.poner('Ana', { personajes: ['peru', 'mundo', 'historia', 'ciencia', 'deporte', 'arte'] });
    await b.ganar('Ana');
    await b.vencer();
  });
  await boton(page, 'Cerrar').click();
  await expect(titulo(page, '¡Ganan Los Causas!')).toBeVisible();
});

test('sin rival la partida espera, y quien dirige puede terminarla con lo que haya', async ({ page }) => {
  await abrir(page, 'personas=2');
  await banco(page, async (b) => {
    await b.iniciar('Ana');
    await b.poner('Ana', { personajes: ['arte'] });
    await b.irse('Beto');
  });
  await expect(page.getByRole('alert')).toContainText('Falta con quién jugar');
  await expect(boton(page, '¡Girar!')).toHaveAttribute('aria-disabled', 'true');
  await boton(page, 'Menú de la sala').click();
  await axe(page, 'menú');
  await boton(page, 'Terminar partida').click();
  await boton(page, 'Sí').or(page.getByRole('dialog').getByRole('button', { name: /^(Sí|Terminar)/ })).first().click();
  await expect(titulo(page, '¡Ganaste!').first()).toBeVisible();
});

test('quien mira no puede responder y se sienta desde su pantalla', async ({ page }) => {
  await abrir(page, 'personas=3');
  await banco(page, async (b) => {
    await b.entrar('Mirón', true);
    await b.iniciar('Ana');
    await b.parar('arte');
    b.ver('Mirón');
  });
  await expect(page.getByText('Estás mirando.')).toBeVisible();
  await expect(opciones(page)).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Opciones' }).getByRole('listitem')).toHaveCount(4);
  await boton(page, 'Sentarme').click();
  await page.getByLabel('Tu apodo').fill('Gina');
  // La partida sigue mientras escribe, y no le cierra la ventana.
  await banco(page, (b) => b.vencer().then(() => b.vencer()));
  await expect(page.getByLabel('Tu apodo')).toHaveValue('Gina');
  await boton(page, 'Ocupar un asiento').click();
  await expect(page.getByRole('region', { name: 'Tu banda' })).toBeVisible();
});

test('final: puestos, otra partida sin doble toque y cambiar las reglas', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    await b.iniciar('Ana');
    await b.repartir();
    await b.ganar('Ana');
    await b.vencer();
  });
  await expect(voz(page)).toHaveText(/La partida terminó/);
  await boton(page, 'Cerrar').click();
  await expect(titulo(page, '¡Ganaste!')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Posiciones' }).getByRole('listitem').first()).toContainText('Ana');
  await axe(page, 'final');
  await page.getByText('Cambiar reglas').click();
  await page.getByRole('radio', { name: /^Corta/ }).check();
  await expect(page.getByText(/^Corta: 4 personajes/)).toBeVisible();
  await boton(page, 'Otra partida').click();
  await expect(titulo(page, 'Pregunta 1')).toBeVisible();
  await expect.poll(() => banco(page, (b) => b.partida().fase)).toBe('gira');
});

test('desempate: se dice entre quiénes y solo ellos responden', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    const seis = ['peru', 'mundo', 'historia', 'ciencia', 'deporte', 'arte'] as const;
    await b.iniciar('Ana');
    await b.poner('Ana', { personajes: [...seis] });
    await b.poner('Beto', { personajes: [...seis], focos: 3 });
    await b.parar('viti');
    await b.responder('Ana', true);
    await b.responder('Beto', true);
    await b.vencer();
    await b.vencer();
  });
  await expect(page.locator('h1')).toHaveText('Desempate');
  await expect(voz(page)).toHaveText(/Desempate entre (Ana y Beto|Beto y Ana)/);
  await banco(page, (b) => b.vencer());
  await expect(opciones(page)).toHaveCount(4);
  await ver(page, 'Caro');
  await expect(page.getByText('Desempatan quienes iban primero.')).toBeVisible();
  await expect(opciones(page)).toHaveCount(0);
});

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 844],
  [640, 360],
  [844, 390],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
] as const;

/** Cada momento, y si tiene que verse entero sin bajar. */
const MOMENTOS: [string, (b: Banco) => Promise<unknown>, boolean][] = [
  ['gira', (b) => b.iniciar('Ana').then(() => b.repartir()), true],
  ['elige', (b) => b.poner('Ana', { personajes: [] }).then(() => b.parar('viti')), true],
  ['personaje', (b) => b.elegir('Ana', 'cine'), true],
  ['premio', (b) => b.responder('Ana', true).then(() => b.vencer()), false],
  ['pregunta', (b) => b.vencer().then(() => b.parar('historia')), true],
  ['resultado', (b) => b.responder('Ana', true).then(() => b.vencer()), false],
  ['final', (b) => b.ganarYa(), false],
];

for (const [nombre, consulta] of [
  ['4 personas', 'personas=4&largas'],
  ['4 personas, letra y nombres anchos', 'personas=4&largas&verdana&anchos'],
  ['20 personas, letra ancha', 'personas=20&largas&verdana'],
  ['3 equipos, letra ancha', 'personas=11&equipos=3&largas&verdana'],
  ['el tablero con 20', 'personas=20&largas&verdana&tablero'],
] as const) {
  test(`nada se corta ni se monta, y lo que se toca está a la vista: ${nombre}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await abrir(page, consulta);
    for (const [momento, llegar, entero] of MOMENTOS) {
      await page.evaluate(`(${llegar.toString()})(window.banco)`);
      await banco(page, (b) => b.detener());
      if (momento === 'final') await boton(page, 'Cerrar').click();
      await page.waitForTimeout(150);
      for (const [width, height] of TAMANOS) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(60);
        // Con nombres de 16 letras anchas se permite bajar en el celular más chico.
        const sinBajar = entero && !(consulta.includes('anchos') && height < 600);
        expect(await revisar(page, sinBajar), `${momento}, ${width}×${height}`).toEqual([]);
        await foto(page, `${nombre.replace(/\W+/g, '-')}-${momento}-${width}x${height}`);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await axe(page, momento);
    }
  });
}
