// De la portada a "Otra ronda" (CI1 a CI5, CI11, CI16 a CI21).
import type { Page } from '@playwright/test';
import { boton, expect, lista, NOMBRES, pararReloj, recibir, secreto, sembrar, test, titular, unaRonda, unosAjustes, verCarta, zona } from './apoyo';

const campo = (page: Page) => page.locator('input:not([type="checkbox"])');
const guardado = (page: Page, donde: 'localStorage' | 'sessionStorage', clave: string) =>
  page.evaluate(([d, c]) => JSON.parse((window as any)[d!].getItem(c!) ?? 'null'), [donde, clave]);

async function anotar(page: Page, ...nombres: string[]) {
  for (const nombre of nombres) {
    await campo(page).fill(nombre);
    await campo(page).press('Enter');
  }
}

/** Todos miran su carta. Devuelve lo que vio cada quien. */
async function repartirTodo(page: Page, total: number) {
  const vistas: string[] = [];
  for (let i = 0; i < total; i++) {
    vistas.push(await verCarta(page));
    await recibir(page).click();
  }
  return vistas;
}

async function sostenerRevelar(page: Page, ms: number) {
  await boton(page, /revelar|sueltes|presionado/i).hover();
  await page.mouse.down();
  await page.clock.runFor(ms);
  await page.mouse.up();
}

test('desde la portada, una ronda entera y otra más', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await page.getByRole('link', { name: 'Jugar a El Impostor' }).click();
  await anotar(page, 'Ana', 'Beto', 'Carla', 'Lucía');
  // El foco sigue en el campo: el teclado del celular no se cierra.
  await expect(campo(page)).toBeFocused();
  await boton(page, 'Repartir 4 cartas').click();

  const vistas = await repartirTodo(page, 4);
  const impostores = vistas.filter((v) => v.includes('impostor'));
  expect(impostores).toHaveLength(1);
  const palabras = new Set(vistas.filter((v) => !v.includes('impostor')));
  expect(palabras.size).toBe(1);
  const ronda = await guardado(page, 'sessionStorage', 'impostor-ronda');

  await expect(titular(page)).toContainText('¿Todos vieron su carta?');
  await boton(page, 'Sí, a jugar').click();
  await expect(titular(page)).toContainText(`Da la primera pista ${ronda.nombres[ronda.empieza]}`);
  await expect(page.getByRole('listitem')).toHaveCount(3);
  await expect(page.getByRole('timer')).toHaveCount(0);

  // Un toque corto no revela nada.
  await sostenerRevelar(page, 300);
  await expect(boton(page, 'Mantenlo presionado')).toBeVisible();
  expect(await page.content()).not.toContain(ronda.palabra);
  await sostenerRevelar(page, 1_700);
  const resultado = page.locator('[data-resultado]');
  await expect(resultado).toContainText('El impostor era');
  await expect(resultado).toContainText(ronda.nombres[ronda.impostores[0]]);
  await expect(resultado).toContainText(ronda.palabra);

  await boton(page, 'Otra ronda').click();
  await expect(titular(page)).toContainText('Pásale el celular a Ana');
  const nueva = await guardado(page, 'sessionStorage', 'impostor-ronda');
  expect(nueva.palabra).not.toBe(ronda.palabra);
  expect(nueva.nombres).toEqual(ronda.nombres);
  expect((await guardado(page, 'localStorage', 'impostor-usadas')).usadas).toEqual([ronda.palabra, nueva.palabra]);
});

test('no empieza con menos de 3, con vacíos ni con repetidos, y dice qué corregir (CI1, CI2)', async ({ page }) => {
  await page.goto('impostor/');
  const aviso = page.getByRole('alert');
  await boton(page, 'Repartir').click();
  await expect(aviso).toHaveText('Faltan 3 jugadores.');
  await anotar(page, '   ');
  await expect(aviso).toHaveText('Escribe un nombre.');
  await anotar(page, 'Ana', 'ana');
  await expect(aviso).toHaveText('Ya está Ana. Agrega algo para distinguirlos.');
  await anotar(page, 'Beto');
  await boton(page, 'Repartir').click();
  await expect(aviso).toHaveText('Falta 1 jugador.');
  // "Repartir" agrega primero lo que quedó escrito.
  await campo(page).fill('Carla');
  await boton(page, 'Repartir').click();
  await expect(titular(page)).toContainText('Ana');
  expect((await guardado(page, 'sessionStorage', 'impostor-ronda')).nombres).toEqual(NOMBRES);
});

test('ordenar, corregir, quitar, borrar y recordar los nombres (CI2, CI3, CI4)', async ({ page }) => {
  await page.goto('impostor/');
  await anotar(page, 'Ana', 'Beto', 'Carla', 'Dani', 'Elsa', 'Fabi', 'Gina');
  const jugadores = () => page.getByRole('button', { name: /^Corregir a / }).allInnerTexts();
  await boton(page, 'Subir a Beto').click();
  await boton(page, 'Bajar a Carla').click();
  await boton(page, 'Corregir a Elsa').click();
  await campo(page).fill('Elisa');
  await boton(page, 'Guardar').click();
  await boton(page, 'Quitar a Gina').click();
  expect(await jugadores()).toEqual(['Beto', 'Ana', 'Dani', 'Carla', 'Elisa', 'Fabi']);

  const impostores = page.getByRole('group', { name: 'Impostores' });
  await expect(impostores.getByRole('button', { name: '3' })).toBeDisabled();
  await impostores.getByRole('button', { name: '2' }).click();
  await boton(page, 'Quitar a Fabi').click();
  await boton(page, 'Quitar a Elisa').click();
  await expect(impostores.getByRole('button', { name: '1' })).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  expect(await jugadores()).toEqual(['Beto', 'Ana', 'Dani', 'Carla']);
  await boton(page, 'Borrar nombres').click();
  await page.reload();
  await expect(page.getByText('Jugadores (0)')).toBeVisible();
  expect((await guardado(page, 'localStorage', 'impostor-ajustes')).nombres).toEqual([]);
});

test('hasta 20 jugadores y 16 letras; la última categoría no se puede quitar', async ({ page }) => {
  await sembrar(page, null, unosAjustes({ nombres: Array.from({ length: 20 }, (_, i) => `Jugador ${i + 1}`), categorias: ['peru'] }));
  await anotar(page, 'Uno más');
  await expect(page.getByRole('alert')).toHaveText('Son 20 jugadores como máximo.');
  await campo(page).fill('Nombre demasiado largo');
  await campo(page).press('Enter');
  await expect(page.getByRole('alert')).toHaveText('Hasta 16 letras.');
  await page.getByText('Categorías: 1 de 18').click();
  const peru = page.getByRole('checkbox', { name: 'Del Perú' });
  await peru.click();
  await expect(peru).toBeChecked();
  await boton(page, 'Todas').click();
  await expect(page.getByText('Categorías: todas (18)')).toBeVisible();
});

test('al recargar vuelve a la misma persona con la carta tapada', async ({ page }) => {
  await page.clock.install();
  await sembrar(page, unaRonda({ turno: 1 }));
  await expect(titular(page)).toContainText('Beto');
  await lista(page);
  await page.reload();
  await expect(titular(page)).toContainText('Beto');
  await expect(secreto(page)).toHaveCount(0);
  await expect(recibir(page)).toHaveCount(0);
  // Si ya la había visto, sigue cerrada: solo queda entregar.
  await verCarta(page);
  await page.reload();
  await expect(boton(page, 'Soy Carla')).toBeVisible();
  await expect(zona(page)).toHaveCount(0);
});

test('"Otra ronda" reparte entre quienes están jugando (CI18)', async ({ page }) => {
  await sembrar(page, unaRonda({ fase: 'revelada', nombres: ['Dani', 'Elsa', 'Fabi', 'Gina'], impostores: [3] }));
  await boton(page, 'Otra ronda').click();
  await expect(titular(page)).toContainText('Dani');
  expect((await guardado(page, 'sessionStorage', 'impostor-ronda')).nombres).toEqual(['Dani', 'Elsa', 'Fabi', 'Gina']);
});

test('"atrás" pregunta antes de salir y no vuelve a la carta anterior (CI11)', async ({ page }) => {
  await page.clock.install();
  await page.goto('./');
  await sembrar(page, null);
  await boton(page, 'Repartir 3 cartas').click();
  await verCarta(page);
  await boton(page, 'Soy Beto').click();

  const dialogo = page.getByRole('dialog', { name: '¿Salir de la ronda?' });
  await page.goBack();
  await expect(dialogo).toBeVisible();
  // Lo que se activa sin querer no sale de la ronda.
  await expect(dialogo.getByRole('button', { name: 'Seguir jugando' })).toBeFocused();
  await dialogo.getByRole('button', { name: 'Seguir jugando' }).click();
  await expect(titular(page)).toContainText('Beto');
  // Tras recargar, sigue puesto.
  await page.reload();
  await expect(titular(page)).toContainText('Beto');
  await page.goBack();
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Salir' }).click();
  await expect(boton(page, 'Repartir 3 cartas')).toBeVisible();
  expect(await guardado(page, 'sessionStorage', 'impostor-ronda')).toBeNull();
  // No quedó una vuelta de más.
  expect(await page.evaluate(() => history.state)).toBeNull();
});

test('desde "Opciones": anular la ronda, o salir', async ({ page }) => {
  await sembrar(page, unaRonda({ turno: 2 }));
  await boton(page, 'Opciones').click();
  await boton(page, 'Anular ronda').click();
  await boton(page, 'Sí').click();
  await expect(titular(page)).toContainText('Ana');
  const ronda = await guardado(page, 'sessionStorage', 'impostor-ronda');
  expect(ronda.palabra).not.toBe('sombrero');

  await boton(page, 'Opciones').click();
  await page.getByRole('checkbox', { name: 'Sonido' }).uncheck();
  await page.getByRole('checkbox', { name: 'Ver sin mantener presionado' }).check();
  await boton(page, 'Cerrar').click();
  // El foco vuelve a donde estaba.
  await expect(boton(page, 'Opciones')).toBeFocused();
  await expect(boton(page, 'Mostrar')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('impostor-silencio'))).toBe('1');

  await boton(page, 'Opciones').click();
  await boton(page, 'Salir').click();
  await boton(page, 'Sí').click();
  await expect(boton(page, 'Repartir 3 cartas')).toBeVisible();
});

test('"Falta alguien" y "Ver mi carta otra vez" dejan repasar', async ({ page }) => {
  await page.clock.install();
  await sembrar(page, unaRonda({ fase: 'listos', turno: 2 }));
  await boton(page, 'Falta alguien').click();
  await boton(page, 'Beto').click();
  await expect(titular(page)).toContainText('¿Eres Beto?');
  expect(await verCarta(page)).toContain('impostor');
  await boton(page, 'Listo').click();
  await boton(page, 'Sí, a jugar').click();

  await boton(page, 'Ver mi carta otra vez').click();
  await boton(page, 'Carla').click();
  expect(await verCarta(page)).toContain('sombrero');
  await boton(page, 'Listo').click();
  await expect(titular(page)).toContainText('Da la primera pista Carla');
});

test('el reloj corre, sobrevive a recargar y avisa al llegar a cero', async ({ page }) => {
  await page.clock.install();
  await sembrar(page, unaRonda({ fase: 'listos', debate: 1 }));
  await pararReloj(page);
  await boton(page, 'Sí, a jugar').click();
  await expect(page.getByRole('timer')).toHaveText('1:00');
  await page.clock.runFor(20_000);
  await page.reload();
  await expect(page.getByRole('timer')).toHaveText(/^0:(40|39)$/);
  await page.clock.runFor(41_000);
  await expect(page.getByRole('alert')).toHaveText('¡Tiempo! Señalen todos a la vez');
});

test('por teclado, o sin mantener, "Revelar" pregunta (CI17)', async ({ page }) => {
  await sembrar(page, unaRonda({ fase: 'debate', impostores: [0, 1], nombres: ['Ana', 'Beto', 'Carla', 'Dani', 'Elsa'] }));
  await boton(page, 'Mantén para revelar').press('Enter');
  await boton(page, 'No').click();
  await boton(page, 'Mantén para revelar').press('Space');
  await boton(page, 'Sí').click();
  await expect(page.locator('[data-resultado]')).toContainText('Los impostores eran');
  await expect(page.locator('[data-resultado]')).toContainText('Ana y Beto');
  await boton(page, 'Cambiar jugadores').click();
  await expect(boton(page, /^Repartir/)).toBeVisible();

  await sembrar(page, unaRonda({ fase: 'debate' }), unosAjustes({ sinMantener: true }));
  await boton(page, 'Revelar').click();
  await boton(page, 'Sí').click();
  await expect(page.locator('[data-resultado]')).toContainText('sombrero');
});

test('sin internet se juega completo y nada sale del equipo (CI21)', async ({ page, context }) => {
  const fuera: string[] = [];
  page.on('request', (r) => !r.url().startsWith('http://127.0.0.1') && !r.url().startsWith('data:') && fuera.push(r.url()));
  await page.clock.install();
  // La escena se descarga en la preparación, sin que nadie la pida.
  const escena = page.waitForResponse((r) => /\/escena-[^/]*\.js$/.test(r.url()));
  await sembrar(page, null);
  await (await escena).finished();
  await context.setOffline(true);
  await boton(page, 'Repartir 3 cartas').click();
  await repartirTodo(page, 3);
  await boton(page, 'Sí, a jugar').click();
  await sostenerRevelar(page, 1_700);
  await expect(page.locator('[data-resultado]')).toBeVisible();
  await boton(page, 'Otra ronda').click();
  await lista(page);
  await expect(zona(page)).toBeVisible();
  expect(fuera).toEqual([]);
});
