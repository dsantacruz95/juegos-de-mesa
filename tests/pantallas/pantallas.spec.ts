// Cada parada entre partidas, en los tamaños que hay en una reunión: nada se corta, se monta ni se hace difícil de tocar.
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import { fotoSimulada, PARADAS } from './paradas.mjs';

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 780],
  [640, 360],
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
      await page.route('https://lh3.googleusercontent.com/**', fotoSimulada);
      await usar(errores);
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

const boton = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

/** Lo que está mal a la vista, con palabras. */
function revisar(page: Page) {
  return page.evaluate(() => {
    const mal: string[] = [];
    const ancho = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ancho) mal.push(`la página se desplaza de lado: ${document.documentElement.scrollWidth} > ${ancho}`);
    const raiz = document.querySelector('dialog[open]') ?? document.body;
    const llamar = (e: Element) => `${e.tagName.toLowerCase()} «${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 40)}»`;
    const seVe = (e: Element) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.oculto, details:not([open]) > :not(summary)');

    // Texto cortado o fuera de la pantalla. Lo que se recorta a propósito lleva puntos suspensivos.
    for (const e of raiz.querySelectorAll<HTMLElement>('h1, h2, p, label, legend, button, a, strong, small, li > span, [data-pie] span')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !seVe(e)) continue;
      if (r.right > ancho + 1 || r.left < -1) mal.push(`se sale: ${llamar(e)}`);
      const estilo = getComputedStyle(e);
      if (estilo.display !== 'inline' && estilo.textOverflow !== 'ellipsis' && estilo.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 1) mal.push(`cortado: ${llamar(e)}`);
    }

    // 44 px para el dedo. Los radios y casillas cubren su tarjeta.
    const tocables = [...raiz.querySelectorAll<HTMLElement>('button, a[href], input, select, summary')].filter(seVe);
    const cajas = tocables.map((e) => {
      const caja = (e.matches('[type=radio], [type=checkbox]') ? (e.closest('label') ?? e) : e).getBoundingClientRect();
      const propia = e.getBoundingClientRect();
      return propia.height > caja.height ? propia : caja;
    });
    tocables.forEach((e, i) => {
      const c = cajas[i]!;
      if (c.width && (c.height < 43.5 || c.width < 43.5)) mal.push(`chico (${Math.round(c.width)}×${Math.round(c.height)}): ${llamar(e)}`);
    });
    // Ninguno encima de otro, salvo lo que va pegado al borde mientras la página pasa por debajo.
    const pegado = (e: Element) => {
      for (let p: Element | null = e; p; p = p.parentElement) if (['sticky', 'fixed'].includes(getComputedStyle(p).position) && p !== raiz) return true;
      return false;
    };
    tocables.forEach((a, i) =>
      tocables.slice(i + 1).forEach((b, k) => {
        const [x, y] = [cajas[i]!, cajas[i + 1 + k]!];
        const junto = Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1;
        if (junto && !a.contains(b) && !b.contains(a) && pegado(a) === pegado(b)) mal.push(`se montan: ${llamar(a)} y ${llamar(b)}`);
      }),
    );
    return mal;
  });
}

/** Al llegar con el teclado, nada queda debajo de lo que va pegado al borde. */
async function sinTapar(page: Page) {
  return page.evaluate(() => {
    const raiz = document.querySelector('dialog[open]') ?? document.body;
    const tapados: string[] = [];
    for (const e of raiz.querySelectorAll<HTMLElement>('button:enabled, a[href], input, select, summary')) {
      if (!e.checkVisibility({ visibilityProperty: true }) || e.closest('details:not([open]) > :not(summary)')) continue;
      e.focus();
      e.scrollIntoView({ block: 'nearest' });
      const r = e.getBoundingClientRect();
      const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!encima || !(e.contains(encima) || encima.contains(e) || encima.closest('label')?.contains(e)))
        tapados.push(`«${e.getAttribute('aria-label') ?? e.textContent ?? e.getAttribute('name')}» bajo «${encima?.textContent?.slice(0, 30)}»`);
    }
    scrollTo(0, 0);
    return tapados;
  });
}

for (const [nombre, url, pasos] of PARADAS) {
  test(nombre, async ({ page }) => {
    await page.goto(url);
    await pasos?.(page);
    // La pantalla de verdad, no lo que sale mientras carga; esa espera es la única sin título.
    const espera = /(un-momento|-cargando)$/.test(nombre);
    await expect(espera ? page.getByText('Un momento…') : page.locator('h1')).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).disableRules(['region', ...(espera ? ['page-has-heading-one'] : [])]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]);
    for (const letra of ['normal', 'ancha']) {
      if (letra === 'ancha') await page.addStyleTag({ content: ANCHA });
      for (const [width, height] of TAMANOS) {
        await page.setViewportSize({ width, height });
        expect(await revisar(page), `${width}×${height}, letra ${letra}`).toEqual([]);
        if (nombre !== 'portada') expect(await sinTapar(page), `tapados en ${width}×${height}, letra ${letra}`).toEqual([]);
      }
    }
  });
}

test('volver va siempre arriba a la izquierda y lleva a la portada', async ({ page }) => {
  const sitios: number[][] = [];
  for (const url of ['zas/', 'zas/#salas', 'bichos/?cuenta=no', 'bichos/', 'bingo/', 'ludo/', 'ludo/#salas', 'ocho-locos/', 'trivia/', 'impostor/']) {
    await page.goto(url);
    const enlace = page.getByRole('link', { name: /^← / });
    const { x, y } = (await enlace.boundingBox())!;
    sitios.push([Math.round(x), Math.round(y)]);
  }
  expect(new Set(sitios.map(String)).size, String(sitios)).toBe(1);
  await page.getByRole('link', { name: '← Otros juegos' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Los Juegos de Viti' })).toBeVisible();
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
] as const) {
  test(`portada en ${width}×${height}: nada cortado y los juegos a mano`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1, name: 'Los Juegos de Viti' })).toBeVisible();
    expect(await revisar(page)).toEqual([]);
    const juegos = page.getByRole('link', { name: /^Jugar a / });
    await expect(juegos).toHaveCount(7);
    // En el celular y en la compu de siempre se ven los siete sin bajar.
    if (width !== 390 && width !== 1366) return;
    for (const juego of await juegos.all()) await expect(juego).toBeInViewport({ ratio: 0.99 });
    // Con letra más ancha basta con que asomen bien.
    await page.addStyleTag({ content: ANCHA });
    for (const juego of await juegos.all()) await expect(juego).toBeInViewport({ ratio: 0.8 });
  });
}

test('Viti se ríe cuando lo tocan y vuelve a lo suyo', async ({ page }) => {
  await page.goto('./');
  const logo = page.getByRole('heading', { level: 1 }).getByRole('img', { name: 'Los Juegos de Viti' });
  const antes = await logo.getAttribute('class');
  await page.getByRole('button', { name: 'Hacer reír a Viti' }).tap();
  await expect(logo).toHaveAttribute('class', /riendo/);
  await expect(logo).toHaveAttribute('class', antes!);
});

test('con movimiento reducido la portada se queda quieta', async ({ page }) => {
  await page.goto('./');
  await page.locator('h1').waitFor();
  expect(await page.evaluate(() => document.getAnimations().filter((a) => a instanceof CSSAnimation).length)).toBe(0);
});

test('privacidad: se llega desde la portada y desde donde se pide entrar', async ({ page }) => {
  await page.goto('bingo/?cuenta=no#salas');
  await expect(page.getByRole('link', { name: 'Privacidad' })).toHaveAttribute('href', '../privacidad/');
  await page.goto('./');
  await page.getByRole('link', { name: 'Privacidad' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacidad, sin vueltas' })).toBeVisible();
  await expect(page.getByRole('main')).toContainText('no tu correo');
  await expect(page.getByRole('link', { name: 'Escríbenos en GitHub' })).toHaveAttribute('href', 'https://github.com/dsantacruz95/juegos-de-mesa/issues');
});

for (const juego of ['zas', 'bichos', 'bingo', 'ludo', 'ocho-locos', 'trivia']) {
  test(`${juego}: con lo de siempre, la sala se crea en dos toques`, async ({ page }) => {
    await page.goto(`${juego}/#salas`);
    await boton(page, 'Crear sala').click();
    await boton(page, 'Crear sala').click();
    await expect(page.getByRole('heading', { name: /^Jugadores \(1\// })).toBeVisible();
  });
}

test('el resumen de la sala sigue lo que se elige', async ({ page }) => {
  await page.goto('bichos/');
  await boton(page, 'Crear sala').click();
  const resumen = page.locator('[data-pie] [aria-hidden=true]').first();
  await expect(resumen).toContainText('Básica');
  await page.getByRole('radio', { name: 'Expansión' }).check();
  await page.getByRole('radio', { name: 'Sin límite' }).check();
  await page.getByLabel('Título de la sala').fill('Los viernes');
  await page.getByLabel('Clave (opcional)').fill('secreta');
  for (const dato of ['Los viernes', 'Expansión', 'Sin límite', 'Con clave']) await expect(resumen).toContainText(dato);
  await page.getByRole('radio', { name: 'Esta pantalla es el tablero' }).check();
  await expect(page.getByLabel('Tu apodo')).toHaveCount(0);
  await expect(resumen).toContainText('Tablero');
});

test('una carga corta no enseña texto; una larga dice qué hacer', async ({ browser }) => {
  const contexto = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await contexto.newPage();
  await page.goto('bichos/?cuenta=nunca');
  const frase = page.getByText(/…$/).first();
  const opacidad = () => frase.evaluate((e) => Number(getComputedStyle(e.closest('div')!).opacity));
  await frase.waitFor({ state: 'attached' });
  expect(await opacidad()).toBeLessThan(0.5);
  await expect.poll(opacidad).toBe(1);
  await expect(page.getByRole('status')).toHaveText('Un momento…');
  await expect(page.getByRole('status')).toContainText('Está tardando más de lo normal', { timeout: 10_000 });
  await contexto.close();
});

test('con movimiento reducido nada se mueve; sin él, solo cambian transform y opacity', async ({ browser }) => {
  for (const reducido of [true, false]) {
    const contexto = await browser.newContext({ reducedMotion: reducido ? 'reduce' : 'no-preference' });
    const page = await contexto.newPage();
    await page.route('https://lh3.googleusercontent.com/**', fotoSimulada);
    for (const url of ['./', 'bichos/?cuenta=no', 'bichos/', 'bingo/?lista=vacia', 'zas/', 'bichos/?ajena=1&gente=3']) {
      await page.goto(url);
      await page.locator('h1').first().waitFor();
      const animadas = await page.evaluate(() =>
        document.getAnimations().flatMap((a) => {
          const efecto = a.effect as KeyframeEffect;
          // El paso entre pantallas lo anima el navegador, a su manera.
          if (efecto.pseudoElement?.startsWith('::view-transition')) return [];
          return efecto.getKeyframes().flatMap((k) => Object.keys(k).filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)));
        }),
      );
      // Los fundidos cortos de `base.css` no son movimiento.
      if (reducido) expect(animadas.filter((p) => p !== 'opacity'), url).toEqual([]);
      else expect([...new Set(animadas)].filter((p) => !['transform', 'opacity', 'translate', 'scale', 'rotate'].includes(p)), url).toEqual([]);
    }
    await contexto.close();
  }
});

test('si la sala termina de crearse justo al volver al lobby, se queda en ella', async ({ browser }) => {
  const contexto = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await contexto.newPage();
  await page.goto('zas/?abrir=luego#salas');
  await boton(page, 'Crear sala').click();
  await boton(page, 'Crear sala').click();
  await page.waitForFunction(() => 'abrir' in (window as unknown as { pantallas: object }).pantallas);
  // La transición hacia el lobby espera su cuadro; ahí en medio se abre la sala.
  await page.evaluate(() => {
    document.startViewTransition = ((cambiar: () => void) => {
      Object.assign(window, { cambiar });
      return { ready: Promise.resolve() };
    }) as never;
  });
  await page.getByRole('button', { name: /Volver|Cancelar/ }).click();
  await page.evaluate(() => (window as unknown as { pantallas: { abrir(): void } }).pantallas.abrir());
  await expect(page).toHaveURL(/#sala=/);
  await page.evaluate(() => (window as unknown as { cambiar(): void }).cambiar());
  await expect(page.getByRole('heading', { name: /^Jugadores \(1\// })).toBeVisible();
  await contexto.close();
});

// Con la prueba base: aquí sí hay errores en la página.
base('si falta una parte del juego, no queda en blanco y se puede volver a cargar', async ({ page }) => {
  const parte = '**/juegos/ludo/ui/Salas.tsx*';
  await page.route(parte, (ruta) => ruta.abort());
  await page.goto('ludo/#salas');
  await expect(page.getByRole('heading', { level: 1, name: 'Algo se rompió' })).toBeVisible();
  expect(await revisar(page)).toEqual([]);
  await page.unroute(parte);
  await boton(page, 'Volver a cargar').click();
  await expect(boton(page, 'Crear sala')).toBeVisible();
});
