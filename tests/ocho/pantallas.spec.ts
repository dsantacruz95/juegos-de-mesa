// La mesa de Ocho locos sobre el banco: en cada tamaño, nada se sale, se tapa ni queda chico para el dedo.
// Cada página se abre una vez y los casos se cambian sin recargar.
import { expect, test, type Page } from '@playwright/test';

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 780],
  [430, 932],
  [640, 360],
  [740, 360],
  [900, 560],
  [1366, 768],
  [1920, 1080],
] as const;

const CASOS = [
  ...[2, 3, 4, 5, 6, 7, 8].map((j) => `jugadores=${j}&n=7&una=j1`),
  ...[1, 2, 7, 15, 32].map((n) => `jugadores=8&n=${n}&una=j1,j3,j5,j7&ausente=j3`),
  'jugadores=8&n=32&turno=j4&castigo=8',
  'jugadores=4&n=15&castigo=32&una=j2',
  'jugadores=2&n=1&turno=j1',
  'jugadores=6&n=2&mano=1,2',
  'jugadores=6&n=7&una=j0&turno=j2',
  'jugadores=6&n=8&robo',
  'jugadores=8&n=20&robo&una=j1,j4',
  'jugadores=8&n=7&parejas&una=j1',
  'jugadores=4&n=7&parejas&turno=j2',
  'jugadores=8&n=7&tablero&una=j0,j4,j7&ausente=j4',
  'jugadores=2&tablero&castigo=8',
];

async function abrir(page: Page, consulta: string, [width, height]: readonly [number, number], anchas = false) {
  await page.setViewportSize({ width, height });
  // Sin movimiento, la medida no depende de la velocidad del equipo.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`tests/ocho/banco.html?${consulta}`);
  await expect(page.locator('main')).toBeVisible();
  if (anchas) await page.addStyleTag({ content: '*{font-family:Verdana,sans-serif!important;letter-spacing:.045em!important}' });
}

const probar = (page: Page, consulta: string) =>
  page.evaluate(async (c) => {
    (window as unknown as { probar(c: string): void }).probar(c);
    // La mano se acomoda cuando ya midió su ancho.
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
  }, consulta);

const pedidos = (page: Page) => page.evaluate(() => (window as unknown as { pedidos: unknown[][] }).pedidos);

/** Todo lo que está mal en lo que se ve ahora. */
const revisar = (page: Page) =>
  page.evaluate(() => {
    const malos: string[] = [];
    const caja = (e: Element) => e.getBoundingClientRect();
    const cruza = (a: DOMRect, b: DOMRect, m = 1) => a.left < b.right - m && b.left < a.right - m && a.top < b.bottom - m && b.top < a.bottom - m;
    const fuera = (c: DOMRect) => c.left < -1 || c.right > innerWidth + 1 || c.top < -1 || c.bottom > innerHeight + 1;
    const raiz = document.documentElement;
    if (raiz.scrollWidth > innerWidth || raiz.scrollHeight > innerHeight) malos.push('la página se desplaza');

    for (const b of document.querySelectorAll<HTMLButtonElement>('main button')) {
      const c = caja(b);
      const nombre = b.getAttribute('aria-label') ?? b.textContent!.trim().slice(0, 20);
      if (!nombre) malos.push('botón sin nombre');
      if (b.dataset.carta) continue;
      if (Math.min(c.width, c.height) < 43.9) malos.push(`chico ${nombre} ${c.width.toFixed()}x${c.height.toFixed()}`);
      if (fuera(c)) malos.push(`fuera ${nombre}`);
      if (b.dataset.ancla) continue;
      const encima = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2);
      if (!b.contains(encima)) malos.push(`tapado ${nombre} por ${encima?.className}`);
      const letras = document.createRange();
      letras.selectNodeContents(b);
      const t = letras.getBoundingClientRect();
      if (t.left < c.left - 0.5 || t.right > c.right + 0.5 || t.top < c.top - 1 || t.bottom > c.bottom + 1) malos.push(`texto cortado ${nombre}`);
    }

    const titulo = document.querySelector('main h1')!;
    if (fuera(caja(titulo)) || caja(titulo).height > 60) malos.push('el título no cabe');
    for (const p of document.querySelectorAll('main p')) if (p.textContent && !p.closest('li') && (fuera(caja(p)) || p.scrollWidth > p.clientWidth + 1)) malos.push(`cortado «${p.textContent}»`);

    const puestos = [...document.querySelectorAll<HTMLElement>('[data-puesto]')];
    const centro = [...document.querySelectorAll('[data-ancla="mazo"], [data-ancla="descarte"]')].map(caja);
    for (const [i, li] of puestos.entries()) {
      const c = caja(li);
      const id = li.dataset.puesto!;
      if (fuera(c)) malos.push(`${id} se sale`);
      if (centro.some((d) => cruza(c, d))) malos.push(`${id} pisa el centro`);
      for (const otro of puestos.slice(i + 1)) if (cruza(c, caja(otro))) malos.push(`se pisan ${id} y ${otro.dataset.puesto}`);
      const foto = li.querySelector('[data-ancla^="foto:"] > :first-child')!;
      const nombre = li.querySelector('p')!;
      if (!caja(foto).width || !caja(nombre).width || !caja(nombre.querySelector('span')!).width) malos.push(`${id} sin foto o sin nombre`);
      // Ni el botón ni las cartas, ya giradas, pisan la cara o el nombre.
      for (const algo of li.querySelectorAll('button, [role="img"] i, [role="img"] b')) {
        if (cruza(caja(algo), caja(foto), 2)) malos.push(`${id}: ${algo.tagName} pisa la foto`);
        if (cruza(caja(algo), caja(nombre), 2)) malos.push(`${id}: ${algo.tagName} pisa el nombre`);
      }
      const pillado = li.querySelector('button');
      const encima = document.elementFromPoint(caja(foto).x + caja(foto).width / 2, caja(foto).y + caja(foto).height / 2);
      if (pillado && encima !== foto) malos.push(`${id}: algo tapa la foto`);
    }

    const lista = document.querySelector('ul[aria-label="Tu mano"]');
    if (lista) {
      const rollo = lista.parentElement!;
      const marco = caja(rollo);
      const abanico = rollo.parentElement!.matches('[class*="abanico"]');
      const toque = abanico ? 20 : 43.9;
      const cartas = [...lista.children];
      if (cartas.some((li) => !li.querySelector('button')!.textContent!.includes('carta '))) malos.push('carta sin nombre');
      for (const li of cartas) {
        const c = caja(li);
        const n = li.querySelector('button')!.dataset.carta;
        // La que no está a la vista se alcanza desplazando la mano.
        if (c.right > marco.right + 1 || c.left < marco.left - 1) {
          if (rollo.scrollWidth <= rollo.clientWidth) malos.push(`carta ${n} fuera sin desplazamiento`);
          continue;
        }
        // En abanico las puntas bajan un poco por el borde: es su curva.
        if (c.bottom > innerHeight + (abanico ? c.height * 0.2 : 14)) malos.push(`carta ${n} baja`);
        if (abanico) continue;
        // Un cuadrado del tamaño de un dedo desde su esquina debe ser suyo.
        for (const [x, y] of [[2, 16], [toque - 3, 16], [2, toque - 3], [toque - 3, toque - 3]] as const) {
          if (!li.contains(document.elementFromPoint(c.x + x, c.y + y))) {
            malos.push(`carta ${n} tapada en ${x},${y}`);
            break;
          }
        }
      }
      if (abanico) {
        // En abanico, lo que asoma de cada carta de lado a lado.
        const asoma = new Map<string, number>();
        const y = marco.top + marco.height * 0.45;
        for (let x = 0; x < innerWidth; x += 2) {
          const id = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-carta]')?.dataset.carta;
          if (id) asoma.set(id, (asoma.get(id) ?? 0) + 2);
        }
        for (const li of cartas) {
          const n = li.querySelector('button')!.dataset.carta!;
          if ((asoma.get(n) ?? 0) < 18) malos.push(`de la carta ${n} asoman ${asoma.get(n) ?? 0}`);
        }
      }
      if (centro.some((d) => cartas.some((li) => cruza(d, caja(li), 8)))) malos.push('la mano pisa el centro');
    }
    return [...new Set(malos)];
  });

for (const anchas of [false, true]) {
  for (const tamano of TAMANOS) {
    test(`${tamano.join('×')}${anchas ? ', letras anchas' : ''}`, async ({ page }) => {
      await abrir(page, CASOS[0]!, tamano, anchas);
      const fallos: string[] = [];
      for (const caso of CASOS) {
        const consulta = anchas ? `${caso}&anchos` : caso;
        await probar(page, consulta);
        fallos.push(...(await revisar(page)).map((m) => `${consulta}: ${m}`));
      }
      // Los nombres de siempre se leen enteros: solo se recortan los larguísimos.
      if (!anchas) {
        await probar(page, 'jugadores=8&n=7');
        const cortados = await page.locator('[data-puesto] p > span:first-of-type').evaluateAll((l) => l.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent));
        expect(cortados).toEqual([]);
      }
      // Elegir color: los cuatro y volver, enteros y del tamaño de un dedo.
      await probar(page, `jugadores=8&n=8&una=j1${anchas ? '&anchos' : ''}`);
      await page.locator('[data-carta="96"]').press('Enter');
      await expect(page.getByRole('group', { name: 'Elige el color' })).toBeVisible();
      fallos.push(...(await revisar(page)).filter((m) => /^(chico|fuera|texto|tapado) (Fucsia|Cian|Lima|Ámbar|Mejor)/.test(m)));
      expect(fallos).toEqual([]);
    });
  }
}

test('«¡Pillado!» se ofrece con hasta siete rivales y no tapa a nadie', async ({ page }) => {
  await abrir(page, 'jugadores=2', [320, 568]);
  for (const tamano of [[320, 568], [390, 780], [740, 360], [1366, 768]] as const) {
    await page.setViewportSize({ width: tamano[0], height: tamano[1] });
    for (const jugadores of [2, 4, 6, 8]) {
      const una = Array.from({ length: jugadores - 1 }, (_, i) => `j${i + 1}`).join();
      await probar(page, `jugadores=${jugadores}&una=${una}&ausente=j1`);
      await expect(page.getByRole('button', { name: /^¡Pillado!/ })).toHaveCount(jugadores - 1);
      expect(await revisar(page), `${tamano} con ${jugadores}`).toEqual([]);
    }
  }
  await page.getByRole('button', { name: '¡Pillado! Beto tiene una carta' }).press('Enter');
  expect(await pedidos(page)).toEqual([['acusar', 30]]);
});

test('con teclado: jugar, elegir color, cancelar con Escape y robar', async ({ page }) => {
  await abrir(page, 'jugadores=4&n=8', [390, 780]);
  const loca = page.locator('[data-carta="96"]');
  await loca.press('Enter');
  await expect(page.getByRole('button', { name: /^Fucsia/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('group', { name: 'Elige el color' })).toBeHidden();
  await expect(loca).toBeFocused();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^Lima/ }).press('Enter');
  expect(await pedidos(page)).toEqual([['jugar', 40, 96, { color: 'lima' }]]);
  await probar(page, 'jugadores=4&n=7');
  await page.getByRole('button', { name: 'Robar', exact: true }).press('Enter');
  expect(await pedidos(page)).toEqual([['robar', 40]]);
});

test('enviada una jugada no sale otra hasta la respuesta, y nada cambia de aspecto', async ({ page }) => {
  await abrir(page, 'jugadores=4&n=7', [390, 780]);
  const sirve = page.locator('[data-carta="28"]');
  const otra = page.locator('[data-carta="42"]');
  const robar = page.getByRole('button', { name: 'Robar', exact: true });
  const aspecto = () => page.locator('[data-carta="4"], [data-carta="42"]').evaluateAll((l) => l.map((b) => getComputedStyle(b).filter));
  const antes = await aspecto();
  await sirve.click();
  await otra.click({ force: true });
  await robar.click();
  expect(await pedidos(page)).toEqual([['jugar', 40, 28, {}]]);
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'true');
  await expect(robar).toBeEnabled();
  expect(await aspecto()).toEqual(antes);

  await page.evaluate(() => (window as unknown as { negar(m: string): void }).negar('jugada_invalida'));
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy');
  await otra.click();
  expect((await pedidos(page)).length).toBe(2);
  // Cambia el turno: la mano vuelve a estar libre.
  await page.evaluate(() => (window as unknown as { hacer(p: object): void }).hacer({ que: 'juega', quien: 'j0', carta: 42 }));
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy');
  await expect(page.locator('main')).toHaveAttribute('data-turno', '41');
});

test('robé una que sirve: jugarla o pasar', async ({ page }) => {
  await abrir(page, 'jugadores=4&mano=4,56,30&robo', [320, 568]);
  await expect(page.getByText('Robaste 3 Cian: ¿la juegas o pasas?')).toBeVisible();
  await expect(page.locator('[data-carta="4"]')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByRole('button', { name: /^Robar/ }).filter({ hasText: 'Robar' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Jugar 3 Cian' }).press('Enter');
  expect(await pedidos(page)).toEqual([['jugar', 40, 30, {}]]);
  await probar(page, 'jugadores=4&mano=4,56,30&robo');
  await page.getByRole('button', { name: 'Pasar' }).press('Enter');
  expect(await pedidos(page)).toEqual([['pasar', 40]]);
});

test('al ganar, la mano vacía no rompe nada', async ({ page }) => {
  const avisos: string[] = [];
  page.on('console', (m) => m.type() === 'error' && avisos.push(m.text()));
  await abrir(page, 'jugadores=4&n=0', [390, 780]);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('ul[aria-label="Tu mano"]')).toBeAttached();
  expect(avisos).toEqual([]);
});

test('«¡Última!» se enciende con dos y viaja con la carta', async ({ page }) => {
  await abrir(page, 'jugadores=4&mano=28,42', [360, 640]);
  const ultima = page.getByRole('button', { name: '¡Última!' });
  await ultima.press('Enter');
  await expect(ultima).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('gritarás al jugar')).toBeVisible();
  await page.locator('[data-carta="28"]').press('Enter');
  expect(await pedidos(page)).toEqual([['jugar', 40, 28, { ultima: true }]]);
  await probar(page, 'jugadores=4&n=7');
  await expect(ultima).toBeDisabled();
});

test('parejas: mi compañero se distingue y no se le puede acusar; el anuncio no tapa botones', async ({ page }) => {
  await abrir(page, 'jugadores=4&parejas&una=j1,j2&anuncio=grito&fijo', [390, 780]);
  const companero = page.locator('[data-puesto="j2"]');
  await expect(companero).toContainText('tu pareja');
  await expect(companero.getByRole('button')).toHaveCount(0);
  await expect(page.locator('[data-puesto="j1"]').getByRole('button')).toHaveCount(1);
  await expect(page.locator('[data-anuncio="grito"]')).toHaveCSS('pointer-events', 'none');
});

/** Lo que la prueba le hace a la mesa desde fuera. */
const mesa = (page: Page, que: 'hacer' | 'negar' | 'cortar' | 'reconectar', dato?: unknown) =>
  page.evaluate(([q, d]) => (window as unknown as Record<string, (d: unknown) => void>)[q as string]!(d), [que, dato] as const);

test('«¡Última!» tocado con la carta en camino se grita al abrirse mi ventana, o se olvida', async ({ page }) => {
  await abrir(page, 'jugadores=4&mano=28,42', [360, 640]);
  const ultima = page.getByRole('button', { name: '¡Última!' });
  await page.locator('[data-carta="28"]').press('Enter');
  await ultima.click();
  await expect(ultima).toHaveAttribute('aria-pressed', 'true');
  await expect(ultima).toContainText('¡anotado!');
  await mesa(page, 'hacer', { que: 'juega', quien: 'j0', carta: 28 });
  await expect.poll(() => pedidos(page)).toEqual([['jugar', 40, 28, {}], ['gritar', 90]]);

  await probar(page, 'jugadores=4&mano=28,42');
  await page.locator('[data-carta="28"]').press('Enter');
  await ultima.click();
  await mesa(page, 'negar', 'jugada_invalida');
  await expect(ultima).toHaveAttribute('aria-pressed', 'false');
  expect(await pedidos(page)).toEqual([['jugar', 40, 28, {}]]);
});

test('«¡Última!» encendido se apaga al robar', async ({ page }) => {
  await abrir(page, 'jugadores=4&mano=28,42', [360, 640]);
  const ultima = page.getByRole('button', { name: '¡Última!' });
  await ultima.press('Enter');
  await mesa(page, 'hacer', { que: 'roba', quien: 'j0', cuantas: 1, mias: [30], decide: true });
  await expect(ultima).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('gritarás al jugar')).toHaveCount(0);
});

test('tras un corte la mano se suelta enseguida y se dice si la jugada no llegó', async ({ page }) => {
  await abrir(page, 'jugadores=4&n=7', [390, 780]);
  const sirve = page.locator('[data-carta="28"]');
  const perdida = page.getByText('Tu jugada no llegó.');
  await sirve.click();
  await mesa(page, 'reconectar');
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy');
  await expect(perdida).toBeVisible();
  await sirve.click();
  await expect(perdida).toHaveCount(0);
  expect((await pedidos(page)).length).toBe(2);

  // Sí llegó: no se dice nada.
  await mesa(page, 'hacer', { que: 'juega', quien: 'j0', carta: 28 });
  await mesa(page, 'reconectar');
  await expect(perdida).toHaveCount(0);

  await probar(page, 'jugadores=4&n=7');
  await mesa(page, 'cortar', true);
  await sirve.click();
  await page.getByRole('button', { name: 'Robar', exact: true }).click();
  await expect(page.getByText('Sin conexión: espera un momento.')).toBeVisible();
  await expect(page.locator('main')).not.toHaveAttribute('aria-busy');
  expect(await pedidos(page)).toEqual([]);
});

test('ningún aviso tapa un «¡Pillado!», y el doble toque acusa una sola vez', async ({ page }) => {
  const caso = 'sala&jugadores=5&una=j1,j2,j3,j4&turno=j1&aviso=Beto salió. Ahora tu pantalla dirige la partida: déjala a la vista.';
  await abrir(page, caso, [320, 568]);
  for (const [width, height] of [[320, 568], [390, 780], [740, 360], [900, 560], [1366, 768]] as const) {
    await page.setViewportSize({ width, height });
    await probar(page, caso);
    await mesa(page, 'negar', 'tarde');
    await expect(page.getByText('Llegaste tarde.')).toBeVisible();
    await expect(page.getByText(/^Beto salió/)).toBeVisible();
    const tapados = await page.getByRole('button', { name: /^¡Pillado!/ }).evaluateAll((l) =>
      l.filter((b) => {
        const c = b.getBoundingClientRect();
        return !b.contains(document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2));
      }).length,
    );
    expect(tapados, `${width}×${height}`).toBe(0);
  }
  await page.getByRole('button', { name: '¡Pillado! Beto tiene una carta' }).dblclick();
  expect(await pedidos(page)).toEqual([['acusar', 30]]);
});
