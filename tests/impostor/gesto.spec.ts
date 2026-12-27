// La carta solo se ve mientras se sostiene (CI6 a CI14).
import { boton, dedos, expect, lista, pararReloj, punto, secreto, sembrar, test, titular, unaRonda, unosAjustes, zona } from './apoyo';

const PALABRA = 'sombrero';

test.beforeEach(async ({ page }) => {
  await page.clock.install();
  await sembrar(page, unaRonda());
});

test('tapada, la palabra no está en la página; al sostener aparece y al soltar se va (CI6, CI7)', async ({ page }) => {
  const carta = await lista(page);
  expect(await page.content()).not.toContain(PALABRA);
  await expect(titular(page)).toContainText('Pásale el celular a Ana');

  const dedo = await dedos(page);
  await dedo.tocar(await punto(carta));
  await expect(secreto(page)).toContainText(PALABRA);
  await expect(secreto(page)).toContainText('Tu palabra es');
  // El nombre y la barra se quitan de en medio, porque la carta puede subir hasta ahí.
  await expect(titular(page)).toBeHidden();
  await expect(boton(page, 'Opciones')).toBeHidden();
  await dedo.soltar();
  await expect(secreto(page)).toHaveCount(0);
  await expect(titular(page)).toBeVisible();
});

test('quien es el impostor lo lee en su carta', async ({ page }) => {
  await sembrar(page, unaRonda({ turno: 1 }));
  const dedo = await dedos(page);
  await dedo.tocar(await punto(await lista(page)));
  await expect(secreto(page)).toContainText('Eres el');
  await expect(secreto(page)).toContainText('impostor');
  expect(await page.content()).not.toContain(PALABRA);
});

test('el texto queda por encima del dedo, aunque toque alto (CI7)', async ({ page }) => {
  const carta = await lista(page);
  for (const alto of [0.75, 0.5, 0.3]) {
    const dedo = await dedos(page);
    const donde = await punto(carta, 0.5, alto);
    await dedo.tocar(donde);
    await expect(secreto(page)).toBeVisible();
    await expect.poll(async () => (await secreto(page).boundingBox())!.y + (await secreto(page).boundingBox())!.height).toBeLessThan(donde.y - 20);
    expect((await secreto(page).boundingBox())!.y).toBeGreaterThanOrEqual(0);
    await dedo.soltar();
    await expect(secreto(page)).toHaveCount(0);
  }
});

test('sacar el dedo de la carta o que el navegador cancele el toque la tapa (CI8)', async ({ page }) => {
  const carta = await lista(page);
  const dedo = await dedos(page);
  await dedo.tocar(await punto(carta));
  await expect(secreto(page)).toBeVisible();
  await dedo.mover({ x: 4, y: 4 });
  await expect(secreto(page)).toHaveCount(0);
  // De vuelta encima, sin levantar el dedo, no se destapa sola.
  await dedo.mover(await punto(carta));
  await page.clock.runFor(1_000);
  await expect(secreto(page)).toHaveCount(0);
  await dedo.soltar();

  await dedo.tocar(await punto(carta));
  await expect(secreto(page)).toBeVisible();
  await dedo.cancelar();
  await expect(secreto(page)).toHaveCount(0);
});

for (const [que, disparar] of [
  ['pierde el foco', `window.dispatchEvent(new Event('blur'))`],
  ['se cierra o navega', `window.dispatchEvent(new Event('pagehide'))`],
  ['se oculta', `Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange'))`],
] as const) {
  test(`si la página ${que}, el texto se quita en la misma tarea (CI8)`, async ({ page }) => {
    const dedo = await dedos(page);
    await dedo.tocar(await punto(await lista(page)));
    await expect(secreto(page)).toBeVisible();
    // Se mira dentro del mismo `evaluate`: sin darle tiempo a otro pintado.
    const queda = await page.evaluate(`(() => { ${disparar}; return document.querySelector('[data-secreto]') !== null; })()`);
    expect(queda).toBe(false);
  });
}

test('girar el celular la tapa; que solo cambie el alto, no (CI8)', async ({ page }) => {
  const dedo = await dedos(page);
  await dedo.tocar(await punto(await lista(page)));
  await expect(secreto(page)).toBeVisible();
  // La barra del navegador que aparece o se va.
  await page.setViewportSize({ width: 360, height: 590 });
  await page.clock.runFor(300);
  await expect(secreto(page)).toBeVisible();
  await page.setViewportSize({ width: 640, height: 360 });
  await expect(secreto(page)).toHaveCount(0);
  await dedo.soltar();
});

test('manda el primer dedo', async ({ page }) => {
  const carta = await lista(page);
  const dedo = await dedos(page);
  await dedo.tocar(await punto(carta), 1);
  await expect(secreto(page)).toBeVisible();
  await dedo.tocar(await punto(carta, 0.2, 0.9), 2);
  await dedo.soltar(2);
  await expect(secreto(page)).toBeVisible();
  await dedo.soltar(1);
  await expect(secreto(page)).toHaveCount(0);
});

test('un toque largo no abre menú ni selecciona nada (CI9)', async ({ page }) => {
  const carta = await lista(page);
  await page.evaluate(() => {
    const visto = ((window as any).visto = {} as Record<string, boolean>);
    for (const tipo of ['touchstart', 'contextmenu']) window.addEventListener(tipo, (e) => (visto[tipo] = e.defaultPrevented));
  });
  const dedo = await dedos(page);
  await dedo.tocar(await punto(carta));
  await page.clock.runFor(1_500);
  await carta.dispatchEvent('contextmenu');
  await expect(secreto(page)).toBeVisible();
  expect(await page.evaluate(() => (window as any).visto)).toEqual({ touchstart: true, contextmenu: true });
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
  expect(await carta.evaluate((e) => [getComputedStyle(e).touchAction, getComputedStyle(e).userSelect])).toEqual(['none', 'none']);
  await dedo.soltar();
});

test('se tapa sola a los 10 segundos aunque nadie avise que se soltó (CI13)', async ({ page }) => {
  const dedo = await dedos(page);
  await dedo.tocar(await punto(await lista(page)));
  await expect(secreto(page)).toBeVisible();
  await page.clock.runFor(9_000);
  await expect(secreto(page)).toBeVisible();
  await page.clock.runFor(1_100);
  await expect(secreto(page)).toHaveCount(0);
});

test('pasar el celular se ofrece solo después de verla medio segundo y soltar (CI10)', async ({ page }) => {
  const carta = await lista(page);
  const pasar = boton(page, 'Soy Beto');
  await expect(page.getByText('Que nadie más mire')).toBeVisible();
  await pararReloj(page);
  const dedo = await dedos(page);
  // Un toque al vuelo no cuenta.
  await dedo.tocar(await punto(carta));
  await dedo.soltar();
  await page.clock.runFor(2_000);
  await expect(pasar).toHaveCount(0);

  await dedo.tocar(await punto(carta));
  await page.clock.runFor(200);
  await expect(secreto(page)).toBeVisible();
  await page.clock.runFor(600);
  await expect(pasar).toHaveCount(0);
  await dedo.soltar();
  await expect(pasar).toBeVisible();

  // Pasado, la carta siguiente llega tapada y por un momento ignora los toques.
  await pasar.click();
  await expect(titular(page)).toContainText('Beto');
  await expect(zona(page)).toHaveAttribute('data-bloqueada', 'true');
  await dedo.tocar(await punto(zona(page)));
  await page.clock.runFor(1_000);
  await expect(secreto(page)).toHaveCount(0);
  await dedo.soltar();
  await page.clock.runFor(100);
  await lista(page);
});

test('visto y soltado, quien recibe el celular no abre la carta ajena presionando', async ({ page }) => {
  const dedo = await dedos(page);
  const donde = await punto(await lista(page));
  await pararReloj(page);
  await dedo.tocar(donde);
  await page.clock.runFor(800);
  await expect(secreto(page)).toContainText(PALABRA);
  await dedo.soltar();

  // Ana no tocó nada más: Beto lee su nombre y presiona donde estaba la carta.
  await expect(titular(page)).toContainText('Pásale el celular a Beto');
  await expect(zona(page)).toHaveCount(0);
  await dedo.tocar(donde);
  await page.clock.runFor(2_000);
  await expect(secreto(page)).toHaveCount(0);
  expect(await page.content()).not.toContain(PALABRA);
  await dedo.soltar();
  // Tampoco tras recargar.
  await page.reload();
  await expect(boton(page, 'Soy Beto')).toBeVisible();
  await expect(zona(page)).toHaveCount(0);

  // Ana puede recuperarla; y Beto, al confirmar, ve la suya.
  await boton(page, 'Ana quiere verla otra vez').click();
  await expect(titular(page)).toContainText('Pásale el celular a Ana');
  await lista(page);
  await page.keyboard.down('Space');
  await expect(secreto(page)).toHaveCount(0);
  await zona(page).focus();
  await page.keyboard.up('Space');
  await page.keyboard.down('Space');
  await page.clock.runFor(800);
  await expect(secreto(page)).toContainText(PALABRA);
  await page.keyboard.up('Space');
  await boton(page, 'Soy Beto').click();
  await page.clock.runFor(500);
  await zona(page).focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(200);
  await expect(secreto(page)).toContainText('impostor');
  await page.keyboard.up('Space');
});

test('la última persona deja el celular al centro antes de "¿Todos vieron?"', async ({ page }) => {
  await sembrar(page, unaRonda({ turno: 2 }));
  const dedo = await dedos(page);
  const donde = await punto(await lista(page));
  await pararReloj(page);
  await dedo.tocar(donde);
  await page.clock.runFor(800);
  await dedo.soltar();
  await expect(boton(page, 'Carla quiere verla otra vez')).toBeVisible();
  await expect(zona(page)).toHaveCount(0);
  await boton(page, 'Ya está al centro').click();
  await expect(titular(page)).toContainText('¿Todos vieron su carta?');
});

test('activarla sin puntero explica cómo verla (lector de pantalla)', async ({ page }) => {
  const carta = await lista(page);
  await carta.evaluate((e: HTMLButtonElement) => e.click());
  await expect(page.getByRole('status').filter({ hasText: 'Ver sin mantener presionado' })).toBeVisible();
  await expect(secreto(page)).toHaveCount(0);
});

test('"Revelar": sacar el dedo lo cancela, y Enter sostenido no responde solo', async ({ page }) => {
  await sembrar(page, unaRonda({ fase: 'debate' }));
  const revelar = page.locator('button', { hasText: /revelar|sueltes|presionado/i });
  const donde = await punto(revelar, 0.5, 0.5);
  await pararReloj(page);
  const dedo = await dedos(page);
  await dedo.tocar(donde);
  await page.clock.runFor(700);
  await expect(revelar).toHaveText('No sueltes…');
  await dedo.mover({ x: donde.x, y: donde.y - 120 });
  await page.clock.runFor(2_000);
  await expect(page.locator('[data-resultado]')).toHaveCount(0);
  await dedo.soltar();

  await revelar.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await expect(page.getByRole('group', { name: '¿Revelar?' })).toBeVisible();
  await expect(boton(page, 'No')).toBeFocused();
  await expect(page.locator('[data-resultado]')).toHaveCount(0);
  await page.keyboard.up('Enter');
});

test('con teclado: se ve mientras se mantiene Espacio o Enter (CI12)', async ({ page }) => {
  const carta = await lista(page);
  await pararReloj(page);
  for (const tecla of ['Space', 'Enter']) {
    await carta.focus();
    await page.keyboard.down(tecla);
    await page.clock.runFor(200);
    await expect(secreto(page)).toContainText(PALABRA);
    await page.keyboard.up(tecla);
    await expect(secreto(page)).toHaveCount(0);
  }
  // Salir con el foco también la tapa.
  await page.keyboard.down('Space');
  await page.clock.runFor(200);
  await expect(secreto(page)).toBeVisible();
  await carta.blur();
  await expect(secreto(page)).toHaveCount(0);
  await page.keyboard.up('Space');
});

test('sin mantener presionado: Mostrar y Tapar, y el lector lo anuncia (CI13, CI14)', async ({ page }) => {
  // Con el gesto normal, el lector no llega al texto.
  const dedo = await dedos(page);
  await dedo.tocar(await punto(await lista(page)));
  await expect(secreto(page)).toBeVisible();
  await expect(page.locator('[aria-hidden="true"] [data-secreto]')).toHaveCount(1);
  expect(await page.locator('body').ariaSnapshot()).not.toContain(PALABRA);
  await dedo.soltar();

  await sembrar(page, unaRonda(), unosAjustes({ sinMantener: true }));
  await expect(zona(page)).toBeDisabled();
  // La caja que anuncia existe vacía desde antes.
  await expect(page.locator('[data-carta] [role="status"]')).toBeEmpty();
  await boton(page, 'Mostrar').click();
  await expect(page.locator('[data-carta] [role="status"]')).toContainText(PALABRA);
  await boton(page, 'Tapar').click();
  await expect(secreto(page)).toHaveCount(0);

  await boton(page, 'Mostrar').click();
  await expect(secreto(page)).toBeVisible();
  await page.clock.runFor(10_100);
  await expect(secreto(page)).toHaveCount(0);
});

for (const x of [0.1, 0.5, 0.9]) {
  test(`al soltar "Revelar" el dedo no pulsa lo que apareció debajo (${x})`, async ({ page }) => {
    await sembrar(page, unaRonda({ fase: 'debate' }));
    const donde = await punto(boton(page, 'Mantén para revelar'), x, 0.5);
    const dedo = await dedos(page);
    await dedo.tocar(donde);
    await expect(page.locator('[data-resultado]')).toBeVisible();
    await dedo.soltar();
    await page.waitForTimeout(500);
    await expect(page.locator('[data-resultado]')).toBeVisible();
    // El primer toque de verdad sí cuenta.
    await dedo.tocar(await punto(boton(page, 'Otra ronda'), 0.5, 0.5));
    await dedo.soltar();
    await expect(titular(page)).toContainText('Pásale el celular a Ana');
  });
}
