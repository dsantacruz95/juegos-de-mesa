// Las pantallas de BINGO en el banco: reglas vistas desde la pantalla, secreto, tamaños, teclado y lector.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import type { Banco } from './banco';

declare global {
  interface Window {
    banco: Banco;
  }
}

/** Con `CAPTURAS=carpeta` se guardan fotos para revisarlas a ojo. */
const foto = async (p: Page, nombre: string) => {
  if (process.env.CAPTURAS) await p.screenshot({ path: `${process.env.CAPTURAS}/${nombre}.png`, fullPage: true });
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
  await expect(page.locator('h1')).toBeVisible({ timeout: 30_000 });
}
const banco = <T>(page: Page, f: (b: Banco, arg: string) => T, arg = '') =>
  page.evaluate(`(${f.toString()})(window.banco, ${JSON.stringify(arg)})`) as Promise<Awaited<T>>;
const ver = (page: Page, quien: string) => banco(page, (b, a) => b.ver(a), quien);
const boton = (donde: Page | Locator, nombre: string | RegExp) => donde.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
const casilla = (page: Page, numero: number) => page.getByRole('button', { name: new RegExp(`^[BINGO] ${numero}(,|$)`) });
const voz = (page: Page) => page.locator('p[role="status"].oculto');
const enElCuerpo = (page: Page) => page.evaluate(() => document.activeElement === document.body);
const letra = (n: number) => 'BINGO'[Math.floor((n - 1) / 15)]!;

async function sinDesbordar(page: Page, donde: string) {
  const mal = await page.evaluate(() => {
    const fuera: string[] = [];
    const ancho = document.documentElement.clientWidth;
    if (document.documentElement.scrollWidth > ancho) fuera.push(`la página se desplaza de lado: ${document.documentElement.scrollWidth} > ${ancho}`);
    for (const e of document.querySelectorAll<HTMLElement>('button, h1, h2, h3, label, p')) {
      const r = e.getBoundingClientRect();
      if (!r.width || e.closest('.oculto, ol') || getComputedStyle(e).visibility === 'hidden') continue;
      if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') fuera.push(`texto cortado: ${e.textContent}`);
      if (r.right > ancho + 1 || r.left < -1) fuera.push(`se sale: ${e.textContent}`);
    }
    return fuera;
  });
  expect(mal, donde).toEqual([]);
}

/** Ni el ✓ ni el marco de una casilla marcada pisan un dígito. */
async function sinPisar(page: Page, donde: string) {
  const pisados = await page.evaluate(() =>
    [...document.querySelectorAll('td[data-marcada]')].flatMap((td) => {
      const n = td.querySelector('b')!.getBoundingClientRect();
      const v = td.querySelector('i')!.getBoundingClientRect();
      const juntos = v.left < n.right && v.right > n.left && v.top < n.bottom && v.bottom > n.top;
      const c = td.getBoundingClientRect();
      const bordes = getComputedStyle(td, '::before').boxShadow.matchAll(/0px 0px 0px ([\d.]+)px inset/g);
      const marco = Math.max(0, ...[...bordes].map((b) => Number(b[1])));
      const cortado = n.top < c.top + marco || n.bottom > c.bottom - marco;
      return juntos || cortado ? [`${td.textContent} (${Math.round(n.width)}×${Math.round(n.height)}, marco ${marco})`] : [];
    }),
  );
  expect(pisados, donde).toEqual([]);
}

/** Ningún botón queda debajo de otra cosa. */
async function sinTapar(page: Page, donde: string) {
  // Con una ventana abierta, lo de atrás está tapado a propósito.
  const botones = page.locator((await page.locator('dialog[open]').count()) ? 'dialog[open] button:visible' : 'button:visible');
  for (let i = 0; i < (await botones.count()); i++) {
    const tapado = await botones.nth(i).evaluate((e) => {
      e.scrollIntoView({ block: 'nearest' });
      const r = e.getBoundingClientRect();
      const encima = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return encima && (e === encima || e.contains(encima)) ? '' : `${e.textContent || e.getAttribute('aria-label')} tapado por ${encima?.textContent?.slice(0, 40)}`;
    });
    expect(tapado, donde).toBe('');
  }
  await page.evaluate(() => scrollTo(0, 0));
}

async function axe(page: Page, donde: string) {
  const { violations } = await new AxeBuilder({ page }).disableRules(['region']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`), donde).toEqual([]);
}

test('CB2: crear pide elegir si juega y la figura; "Otra forma" pide 4 casillas', async ({ page }) => {
  await abrir(page, 'crear');
  await page.getByLabel('Título de la sala').fill('Los viernes');
  await boton(page, 'Crear sala').click();
  await expect(page.getByRole('alert')).toHaveText('Elige si vas a jugar.');
  await expect(page.getByLabel('Tu apodo')).toHaveCount(0);
  await page.getByLabel('Sí, dame una cartilla').check();
  await boton(page, 'Crear sala').click();
  await expect(page.getByRole('alert')).toHaveText('Elige una figura.');
  await expect(page.getByRole('radio', { name: /./ })).toHaveCount(16);
  await page.getByRole('radio', { name: 'Otra forma' }).check();
  const dibujo = page.getByRole('group', { name: 'Dibuja la figura' });
  await expect(dibujo.getByRole('button')).toHaveCount(24);
  for (const n of ['Fila 1, columna 1', 'Fila 1, columna 2', 'Fila 1, columna 3']) await boton(dibujo, n).click();
  await boton(page, 'Crear sala').click();
  await expect(page.getByRole('alert')).toHaveText('Sombrea al menos 4 casillas.');
  await boton(dibujo, 'Fila 2, columna 1').click();
  await expect(page.getByText('4 casillas', { exact: true })).toBeVisible();
  await axe(page, 'crear');
  await sinDesbordar(page, 'crear');
  await page.getByLabel('Tu apodo').fill('Rita');
  await boton(page, 'Crear sala').click();
  await expect(page.getByRole('heading', { name: 'Hay que completar: Otra forma' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Tu cartilla N.º 1' })).toBeVisible();
  await expect(page.getByText('El cantador también juega.')).toBeVisible();
});

test('partida completa: otra forma, cambiar cartilla, castigo, rechazo, volver a cantar y ganador', async ({ page }) => {
  await abrir(page, 'crear');
  await page.getByLabel('Título de la sala').fill('Los viernes');
  await page.getByLabel('No, solo canto').check();
  await page.getByRole('radio', { name: 'Otra forma' }).check();
  for (const n of [1, 2, 3, 4]) await boton(page, `Fila 1, columna ${n}`).click();
  await boton(page, 'Crear sala').click();
  await expect(page.getByText('Faltan jugadores: se necesitan al menos 2.')).toBeVisible();
  await banco(page, async (b) => {
    await b.entrar('Ana');
    await b.entrar('Beto');
  });

  // CB8: la espera, con cartilla nueva al pedirla.
  await ver(page, 'Ana');
  await expect(page.getByRole('heading', { name: 'Tu cartilla N.º 1' })).toBeVisible();
  await boton(page, 'Cambiar cartilla').click();
  await expect(page.getByRole('heading', { name: 'Tu cartilla N.º 3' })).toBeVisible();

  await ver(page, 'cantador');
  await expect(boton(page, /Cambiar cartilla/)).toHaveCount(0);
  await boton(page, 'Empezar partida').click();
  await expect(page.locator('h1')).toHaveText(/Cantas tú/);
  await boton(page, 'Sacar bolilla').click();
  await expect(page.getByText('Van 1 de 75')).toBeVisible();

  // CB15: tocar uno que no ha salido castiga y se dice en texto.
  await ver(page, 'Ana');
  await expect(boton(page, /Cambiar cartilla/)).toHaveCount(0);
  const [pedidos, cartilla, salidas] = await banco(page, (b) => [b.pedidos('Ana'), b.cartilla('Ana'), b.salidas()] as const);
  const falso = cartilla.find((n) => n && !salidas.includes(n) && !pedidos.includes(n))!;
  await casilla(page, falso).tap();
  await expect(page.getByText(new RegExp(`El ${falso} no ha salido\\. Espera [1-3] s`)).first()).toBeVisible();
  await expect(voz(page)).toHaveText(`El ${falso} no ha salido. Espera 3 segundos.`);
  await expect(casilla(page, falso)).toHaveAttribute('aria-pressed', 'false');

  // CB18 y CB19: BINGO apagado hasta completar; los pedidos se marcan tocando.
  const gritar = page.locator('main > button').last();
  await expect(gritar).toHaveText('BINGO');
  await expect(gritar).toHaveAttribute('aria-disabled', 'true');
  for (const n of pedidos) await banco(page, (b, a) => b.sacar(Number(a)), String(n));
  await expect(page.getByText(/no ha salido/).first()).toBeHidden({ timeout: 10_000 });
  for (const n of pedidos.slice(0, 3)) {
    await casilla(page, n).tap();
    await expect(casilla(page, n)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(gritar).toHaveAttribute('aria-disabled', 'true');
  await casilla(page, pedidos[3]!).tap();
  await expect(gritar).toHaveText('★ ¡BINGO! ★');
  await axe(page, 'jugador');
  await gritar.tap();
  await expect(gritar).toHaveText('Cantaste: espera');
  await expect(page.getByText('Cantaste BINGO. El cantador lo está revisando.')).toBeVisible();

  // CB20 y CB23: el cantador ve la cartilla y rechaza, con confirmación.
  await ver(page, 'cantador');
  const cola = page.getByRole('region', { name: '¡BINGO!' });
  await expect(cola.getByRole('table', { name: 'Cartilla de Ana' })).toBeVisible();
  await expect(cola.getByRole('table').getByText('✓')).toHaveCount(4);
  await expect(boton(page, /Sacar|Espera/)).toHaveCount(0);
  expect(await enElCuerpo(page)).toBe(false);
  await axe(page, 'cola');
  await boton(cola, 'Rechazar').click();
  await boton(cola, 'Sí, rechazar').click();
  await expect(cola).toHaveCount(0);
  await expect(voz(page)).toContainText('Rechazaron el BINGO de Ana');
  expect(await enElCuerpo(page)).toBe(false);

  await ver(page, 'Ana');
  await expect(gritar).toHaveText('Espera otra bolilla');
  await banco(page, (b) => b.sacar());
  await expect(gritar).toHaveText('★ ¡BINGO! ★');
  await gritar.tap();
  await expect(gritar).toHaveText('Cantaste: espera');

  await ver(page, 'cantador');
  await boton(page, 'Aceptar: gana Ana').click();
  // CB26: el nombre con animación; Escape cierra y el foco queda en el título del final.
  const capa = page.getByRole('dialog');
  await expect(capa).toContainText('Gana');
  await expect(capa).toContainText('Ana');
  await expect(boton(capa, 'Cerrar')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(capa).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText('¡Ana gana!');
  expect(await enElCuerpo(page)).toBe(false);
  await expect(page.getByRole('table', { name: 'Cartilla de Ana' })).toBeVisible();
  await axe(page, 'final');

  // Quien entra con la partida ya terminada no ve la celebración otra vez.
  await ver(page, 'Ana');
  await expect(page.locator('h1')).toHaveText('¡Ganaste!');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(boton(page, 'Cambiar cartilla')).toBeVisible();

  await ver(page, 'cantador');
  await boton(page, 'Otra partida').click();
  await expect(page.locator('h1')).toHaveText(/Cantas tú/);
  await expect(page.getByText('Van 0 de 75')).toBeVisible();
});

test('CB26: quien está mirando cuando se acepta ve la capa, una sola vez', async ({ page }) => {
  await abrir(page, 'figura=esquinas');
  await banco(page, async (b) => {
    b.iniciar();
    await b.completar('Beto');
    await b.cantar('Beto');
  });
  await ver(page, 'Ana');
  await expect(page.getByText('Beto cantó BINGO. El cantador lo está revisando.')).toBeVisible();
  // La acepta el cantador sin cambiar de pantalla.
  await page.evaluate(() => window.banco.aceptar());
  const capa = page.getByRole('dialog');
  await expect(capa).toContainText('Beto');
  await boton(capa, 'Cerrar').tap();
  await expect(capa).toHaveCount(0);
  await expect(page.locator('h1')).toHaveText('¡Beto gana!');
  await expect(page.getByText('Esperando a que el cantador empiece otra partida…')).toBeVisible();
});

test('CB13: en la pantalla de quien juega o mira no queda rastro de las bolillas anteriores', async ({ page }) => {
  const foto = async (anteriores: number[]) => {
    await abrir(page, 'figura=full');
    await banco(page, (b) => b.entrar('Zoe', true));
    await ver(page, 'Ana');
    await banco(page, (b) => b.iniciar());
    const salidas: number[] = [...anteriores, 75];
    for (const n of salidas) {
      await banco(page, (b, a) => b.sacar(Number(a)), String(n));
      await expect(page.getByRole('img', { name: `Bolilla ${letra(n)} ${n}` })).toBeVisible();
    }
    await expect(voz(page)).toHaveText('Salió O 75.');
    const htmlJugador = await page.locator('#root').innerHTML();
    const arbol = await page.locator('#root').ariaSnapshot();
    await ver(page, 'Zoe');
    await expect(page.getByRole('img', { name: 'Bolilla O 75' })).toBeVisible();
    const mirando = await page.locator('#root').innerHTML();
    // El código de la sala cambia en cada carga, y el lienzo 3D (sin texto) llega cuando llega.
    const limpio = (t: string) => t.replace(/<canvas[^>]*><\/canvas>/g, '').replace(/data-escena="3d"/g, 'data-escena="2d"').replace(/[0-9A-Z]{6}(?=<|")/g, 'SALA').replace(/Sala [0-9A-Z]{6}/g, 'Sala');
    return [htmlJugador, arbol, mirando].map(limpio);
  };
  // Dos historias distintas con la misma última bolilla dan exactamente la misma pantalla.
  const una = await foto([1, 2, 3, 4]);
  const otra = await foto([20, 35, 50, 65]);
  expect(otra).toEqual(una);
});

test('doble toque: una sola bolilla, y aceptar o rechazar no arrastra al siguiente', async ({ page }) => {
  await abrir(page, 'figura=esquinas');
  await banco(page, (b) => b.iniciar());
  await boton(page, 'Sacar bolilla').dblclick();
  await expect(boton(page, 'Espera…')).toBeVisible();
  await boton(page, 'Espera…').click({ force: true });
  expect(await banco(page, (b) => b.salidas().length)).toBe(1);

  await banco(page, async (b) => {
    await b.completar('Ana');
    await b.completar('Beto');
    await b.cantar('Ana');
    await b.cantar('Beto');
  });
  const cola = page.getByRole('region', { name: '¡BINGO!' });
  await expect(cola.getByRole('listitem')).toHaveCount(2);
  await boton(cola, 'Rechazar').click();
  await boton(cola, 'Sí, rechazar').dblclick();
  await expect(cola.getByRole('listitem')).toHaveCount(1);
  // El segundo toque no le preguntó ni resolvió nada al siguiente.
  await expect(boton(cola, 'Aceptar: gana Beto')).toBeVisible();
  const van = await banco(page, (b) => b.salidas().length);
  await boton(cola, 'Rechazar').click();
  await boton(cola, 'Sí, rechazar').dblclick();
  await expect(cola).toHaveCount(0);
  expect(await banco(page, (b) => b.salidas().length)).toBe(van);
});

test('CB25: si canta el cantador, todos ven su cartilla', async ({ page }) => {
  await abrir(page, 'figura=esquinas&juega');
  await banco(page, async (b) => {
    b.iniciar();
    await b.completar('cantador');
    await b.cantar('cantador');
  });
  await ver(page, 'Ana');
  await expect(page.getByRole('table', { name: 'Cartilla de quien canta' })).toBeVisible();
  await boton(page, 'Ver mi cartilla').tap();
  await expect(page.getByRole('table', { name: /Tu cartilla/ })).toBeVisible();
});

test('CB28: quien llega tarde mira y juega la siguiente', async ({ page }) => {
  await abrir(page);
  await banco(page, async (b) => {
    b.iniciar();
    await b.sacar();
    await b.entrar('Zoe');
  });
  await ver(page, 'Zoe');
  await expect(page.getByText('Juegas desde la próxima partida.')).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(boton(page, /BINGO/)).toHaveCount(0);
});

test('CB17: con las 75 afuera, el cantador termina sin ganador y no hay capa', async ({ page }) => {
  test.setTimeout(400_000);
  await abrir(page);
  await banco(page, async (b) => {
    b.iniciar();
    for (let i = 0; i < 75; i++) await b.sacar();
  });
  await boton(page, 'Terminar sin ganador').click();
  await boton(page, 'Sí').click();
  await expect(page.locator('h1')).toHaveText('Nadie ganó esta vez');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('CB34: se juega y se canta solo con el teclado', async ({ page }) => {
  await abrir(page, 'figura=esquinas&juega');
  await boton(page, 'Empezar partida').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('h1')).toHaveText('Cantas tú');
  expect(await enElCuerpo(page)).toBe(false);
  const pedidos = await banco(page, (b) => b.pedidos('cantador'));
  for (const n of pedidos) {
    await banco(page, (b, a) => b.sacar(Number(a)), String(n));
    await casilla(page, n).focus();
    await page.keyboard.press('Space');
    await expect(casilla(page, n)).toHaveAttribute('aria-pressed', 'true');
    await expect(casilla(page, n)).toBeFocused();
  }
  await boton(page, '★ ¡BINGO! ★').focus();
  await page.keyboard.press('Enter');
  const cola = page.getByRole('region', { name: '¡BINGO!' });
  await expect(cola.getByRole('heading')).toBeFocused();
  await boton(cola, /Aceptar/).focus();
  await page.waitForTimeout(700);
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  expect(await enElCuerpo(page)).toBe(false);
});

test('menú: silencio, jugadores, expulsar y ayuda', async ({ page }) => {
  await abrir(page, 'jugadores=3');
  await boton(page, 'Empezar partida').click();
  await boton(page, 'Silencio').click();
  await expect(boton(page, 'Silencio')).toHaveAttribute('aria-pressed', 'true');
  await boton(page, 'Silencio').click();
  await boton(page, 'Menú').click();
  const menu = page.getByRole('dialog');
  await expect(menu).toContainText('Jugadores (3/20)');
  await menu.getByText('Cómo se juega').click();
  await axe(page, 'menú');
  await boton(menu, 'Expulsar a Beto').click();
  await boton(menu, 'Sí').click();
  await expect(menu).toContainText('Jugadores (2/20)');
  await page.keyboard.press('Escape');
  await expect(boton(page, 'Sacar bolilla')).toBeVisible();
});

test('cambiar el objetivo en la espera avisa a quien le cambian la cartilla', async ({ page }) => {
  await abrir(page);
  await boton(page, 'Cambiar objetivo').click();
  await page.getByRole('radio', { name: 'FULL' }).check();
  await boton(page, 'Usar esta figura').click();
  await expect(page.getByRole('heading', { name: 'Hay que completar: FULL' })).toBeVisible();
});

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 844],
  [640, 360],
  [768, 1024],
  [1280, 800],
] as const;

for (const fuente of ['', '&verdana']) {
  test(`CB31: 20 jugadores con apodos largos, en todos los tamaños${fuente ? ', con Verdana' : ''}`, async ({ page }) => {
    test.setTimeout(240_000);
    const revisar = async (pantalla: string, comprobar?: (ancho: number, alto: number) => Promise<void>) => {
      for (const [ancho, alto] of TAMANOS) {
        await page.setViewportSize({ width: ancho, height: alto });
        const donde = `${pantalla} ${ancho}×${alto}${fuente}`;
        await page.waitForTimeout(150);
        await sinDesbordar(page, donde);
        await sinTapar(page, donde);
        await sinPisar(page, donde);
        await comprobar?.(ancho, alto);
        if (process.env.CAPTURAS) await page.screenshot({ path: `${process.env.CAPTURAS}/${donde.replaceAll(' ', '-').replace('&', '')}.png`, fullPage: true });
      }
    };
    const cabe = (boton_: Locator, donde: string) => async (ancho: number, alto: number) => {
      // En 360 × 640 y más, lo principal se ve sin desplazarse.
      if (ancho < 360) return;
      const caja = (await boton_.boundingBox())!;
      expect(caja.y + caja.height, `${donde} ${ancho}×${alto}`).toBeLessThanOrEqual(alto + 1);
    };
    const casillas = async (ancho: number) => {
      const caja = (await page.locator('[data-casilla]').first().boundingBox())!;
      expect(caja.height).toBeGreaterThanOrEqual(43.5);
      if (ancho >= 360) expect(caja.width).toBeGreaterThanOrEqual(44);
    };

    await abrir(page, `crear${fuente}`);
    await page.getByRole('radio', { name: 'Otra forma' }).check();
    await revisar('crear');

    await abrir(page, `jugadores=19&juega&anchos${fuente}`);
    await revisar('espera-cantador');
    await ver(page, 'WWWWWWWWWWWWWW00');
    await revisar('espera-jugador');
    await banco(page, async (b) => {
      b.iniciar();
      await b.sacar(68);
    });
    await revisar('jugador', async (ancho, alto) => {
      await casillas(ancho);
      await cabe(page.locator('main > button').last(), 'BINGO')(ancho, alto);
    });
    await ver(page, 'cantador');
    await revisar('cantador-juega', casillas);
    await banco(page, async (b) => {
      await b.completar('WWWWWWWWWWWWWW00');
      await b.completar('WWWWWWWWWWWWWW01');
      await b.cantar('WWWWWWWWWWWWWW00');
      await b.cantar('WWWWWWWWWWWWWW01');
    });
    await revisar('cola-juega', async (ancho, alto) => {
      await expect(page.locator('td[data-marcada]').first()).toBeVisible();
      await cabe(boton(page, /Aceptar/), 'Aceptar')(ancho, alto);
      await cabe(boton(page, 'Rechazar'), 'Rechazar')(ancho, alto);
      await cabe(page.getByRole('table', { name: /Cartilla de/ }), 'cartilla')(ancho, alto);
    });
    await boton(page, /Aceptar/).click();
    await page.getByRole('dialog').waitFor();
    await revisar('ganador');
    await boton(page.getByRole('dialog'), 'Cerrar').click();
    await revisar('final-cantador');

    await abrir(page, `jugadores=2&anchos${fuente}`);
    await banco(page, async (b) => {
      b.iniciar();
      await b.sacar(68);
    });
    await revisar('cantador-solo', async (ancho, alto) => {
      await cabe(boton(page, /Sacar|Espera/), 'Sacar')(ancho, alto);
      // Las 75 enteras, sin desplazarse.
      await expect(page.getByRole('region', { name: 'Bolillas que han salido' }).getByRole('listitem')).toHaveCount(75);
      const ultima = (await page.getByRole('list', { name: 'O', exact: true }).locator('li').last().boundingBox())!;
      expect(ultima.y + ultima.height).toBeLessThanOrEqual(alto + 1);
    });
    await banco(page, (b) => b.entrar('Zoe', true));
    await ver(page, 'Zoe');
    await revisar('mira');
  });
}

test('CB32 y CB33: en 3D se ve la escena; sin WebGL se juega en 2D', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await abrir(page, 'juega');
  await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 30_000 });
  await banco(page, async (b) => {
    b.iniciar();
    await b.sacar();
  });
  await ver(page, 'Ana');
  await expect(page.locator('[data-escena="3d"]')).toBeVisible({ timeout: 30_000 });

  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
      return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
    } as typeof original;
  });
  errores.length = 0;
  await abrir(page, 'figura=esquinas');
  await banco(page, (b) => b.iniciar());
  await ver(page, 'Ana');
  const [n] = await banco(page, (b) => b.pedidos('Ana'));
  await banco(page, (b, a) => b.sacar(Number(a)), String(n));
  await casilla(page, n!).tap();
  await expect(casilla(page, n!)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-escena="2d"]')).toBeVisible();
  // Three.js avisa por consola que no pudo crear el contexto: es lo esperado.
  errores.splice(0, errores.length, ...errores.filter((e) => !/WebGL/i.test(e)));
});

test('CB33: con movimiento reducido no se descarga el confeti', async ({ page }) => {
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(r.url()));
  await abrir(page, 'figura=esquinas');
  await banco(page, async (b) => {
    b.iniciar();
    await b.completar('Ana');
    await b.cantar('Ana');
  });
  await boton(page, 'Aceptar: gana Ana').click();
  await page.getByRole('dialog').waitFor();
  await page.waitForTimeout(500);
  expect(pedidos.filter((u) => u.includes('confeti'))).toEqual([]);
});

test('la pantalla de quien juega no se apaga durante la partida', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { despiertos: number };
    w.despiertos = 0;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: { request: async () => (w.despiertos++, { release: async () => void w.despiertos-- }) },
    });
  });
  const despiertos = () => page.evaluate(() => (window as unknown as { despiertos: number }).despiertos);
  await abrir(page);
  await banco(page, (b) => b.entrar('Mira', true));
  await ver(page, 'Ana');
  await expect(page.getByRole('heading', { name: 'Tu cartilla N.º 1' })).toBeVisible();
  // En la espera el celular se puede apagar.
  expect(await despiertos()).toBe(0);
  await banco(page, (b) => b.iniciar());
  await expect.poll(despiertos).toBe(1);
  await ver(page, 'Mira');
  await expect(page.getByText('Estás mirando.')).toBeVisible();
  await expect.poll(despiertos).toBe(0);
});

test('quien mira se sienta en la espera y al terminar, nunca en plena partida ni con la sala llena', async ({ page }) => {
  await abrir(page, 'figura=esquinas');
  await banco(page, async (b) => {
    await b.entrar('Mira', true);
    await b.entrar('Luz', true);
  });
  const sentarme = async (apodo: string) => {
    await boton(page, 'Sentarme').click();
    await page.getByRole('dialog').getByLabel('Tu apodo').fill(apodo);
    await foto(page, `sentarme-dialogo-${apodo}`);
    await boton(page, 'Ocupar un asiento').click();
  };
  await ver(page, 'Mira');
  await foto(page, 'sentarme-espera');
  await sentarme('Mira');
  await expect(page.getByRole('heading', { name: /^Tu cartilla N.º/ })).toBeVisible();
  await expect(boton(page, 'Sentarme')).toHaveCount(0);

  await banco(page, (b) => b.iniciar());
  await ver(page, 'Luz');
  await expect(page.getByText('Estás mirando.')).toBeVisible();
  await expect(boton(page, 'Sentarme')).toHaveCount(0);

  await banco(page, async (b) => {
    await b.completar('Ana');
    await b.cantar('Ana');
    b.aceptar();
  });
  await boton(page.getByRole('dialog'), 'Cerrar').click();
  await expect(boton(page, 'Sentarme')).toBeVisible();
  await foto(page, 'sentarme-final');
  await sinDesbordar(page, 'final con Sentarme');
  await sentarme('Luz');
  await expect(page.getByRole('heading', { name: /^Tu cartilla N.º/ })).toBeVisible();
});

test('con 20 cartillas no se ofrece sentarse', async ({ page }) => {
  await abrir(page, 'jugadores=20');
  await banco(page, (b) => b.entrar('Mira', true));
  await ver(page, 'Mira');
  await expect(page.getByRole('heading', { name: 'Jugadores (20/20)' })).toBeVisible();
  await expect(boton(page, 'Sentarme')).toHaveCount(0);
});

for (const [width, height, fuente] of [
  [320, 568, ''],
  [320, 568, 'verdana'],
  [360, 640, ''],
  [390, 844, ''],
  [740, 360, ''],
  [740, 360, 'verdana'],
  [768, 1024, ''],
  [1280, 800, ''],
] as const) {
  test(`quien canta y juega marca y canta con un BINGO en cola: ${width}×${height} ${fuente}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await abrir(page, `figura=esquinas&juega${fuente && '&verdana'}`);
    const mios = await banco(page, async (b) => {
      b.iniciar();
      for (const n of b.pedidos('cantador')) await b.sacar(n);
      await b.completar('Ana');
      await b.cantar('Ana');
      return b.pedidos('cantador');
    });
    const cola = page.getByRole('region', { name: '¡BINGO!' });
    const mia = page.getByRole('table', { name: /^Tu cartilla número/ });
    await expect(cola.getByRole('button', { name: 'Aceptar: gana Ana' })).toBeVisible();
    await expect(mia).toBeVisible();
    await sinDesbordar(page, 'cola con cartilla');
    await sinPisar(page, 'la que se revisa, achicada');
    await sinTapar(page, 'cola con cartilla');
    await foto(page, `cola-canta-juega-${width}x${height}${fuente && '-verdana'}`);
    // Echado y en pantallas grandes, las dos cartillas se ven a la vez, sin desplazar.
    if (width >= 700) {
      await expect(mia).toBeInViewport({ ratio: 0.99 });
      await expect(cola.getByRole('button', { name: 'Aceptar: gana Ana' })).toBeInViewport({ ratio: 0.99 });
    }
    for (const n of mios) await casilla(page, n).click();
    await boton(page, '★ ¡BINGO! ★').click();
    await expect(cola.getByRole('listitem')).toHaveCount(2);
    await sinDesbordar(page, 'dos en cola');
  });
}
