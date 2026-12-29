// Ludo con salas de verdad contra los emuladores: `npm run test:ludo-salas`.
// Las reglas se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan.
import type { Page } from '@playwright/test';

import { boton, codigoDe, expect, foto, test, titulo } from '../bingo/sala-apoyo';

const PC = { width: 1366, height: 768 };
const CELULAR = { width: 390, height: 780 };
/** Quien crea la sala la ve en 3D, menos en GitHub, que no tiene tarjeta gráfica; los demás, siempre en 2D. */
const sin3D = !!process.env.GITHUB_ACTIONS;

const tirar = (p: Page) => boton(p, 'Tirar el dado');
const fichas = (p: Page) => p.locator('[data-ficha]');
const final = (p: Page) => p.locator('dialog[aria-labelledby="titulo-final"]');
const casa = (p: Page, texto: string) => boton(p, `Casa ${texto}`);
const turnoDe = (p: Page) => p.locator('[data-turno]').first().getAttribute('data-turno');

/** El dado de quien dirige sale de una tanda fija, cargada hacia los números altos: la partida no se eterniza. */
const cargarDado = (p: Page) =>
  p.addInitScript(() => {
    const tanda = [6, 5, 6, 4, 3, 6, 2, 1, 5];
    let i = 0;
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = ((a: ArrayBufferView) => {
      if (!(a instanceof Uint32Array) || a.length !== 2) return original(a as Uint8Array<ArrayBuffer>);
      a[0] = Math.floor(((tanda[i++ % tanda.length]! - 0.5) / 6) * 2 ** 32);
      a[1] = 0;
      return a;
    }) as Crypto['getRandomValues'];
  });

/** Quien tenga algo que tocar, lo toca: el dado o la primera ficha que se puede mover. */
async function jugarPaso(paginas: Page[]): Promise<boolean> {
  for (const p of paginas) {
    for (const algo of [fichas(p).first(), tirar(p)]) {
      if (!(await algo.isVisible())) continue;
      // Puede irse entre mirarlo y tocarlo.
      if (await algo.click({ timeout: 2_000 }).then(() => true, () => false)) return true;
    }
  }
  return false;
}

/** Juega hasta que `paginas[0]` cumpla la condición. */
async function jugarHasta(paginas: Page[], listo: () => Promise<boolean>) {
  while (!(await listo())) {
    if (!(await jugarPaso(paginas))) await paginas[0]!.waitForTimeout(150);
  }
}

async function crear(p: Page, { apodo, ajustes }: { apodo?: string; ajustes?: (p: Page) => Promise<unknown> } = {}) {
  await p.goto('ludo/#salas');
  await boton(p, 'Crear sala').click();
  if (apodo) await p.getByLabel('Tu apodo').fill(apodo);
  await ajustes?.(p);
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('region', { name: 'Invitar' })).toBeVisible();
  return codigoDe(p);
}

/** En una PC, las cuatro casas se ven enteras sin bajar la página. */
const casasEnteras = async (p: Page) => {
  for (const color of ['Celeste', 'Magenta', 'Lima', 'Ámbar']) {
    await expect(p.getByRole('button', { name: new RegExp(`^Casa ${color}`) })).toBeInViewport({ ratio: 1 });
  }
};

async function entrar(p: Page, codigo: string, apodo: string) {
  await p.goto(`ludo/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
  await expect(p.getByRole('heading', { name: /^Jugadores|^Tu turno|^Turno de|^¡Tu turno/ }).first()).toBeVisible();
}

const sinLimite = (p: Page) => p.getByRole('radio', { name: 'Sin límite' }).check();
const empezar = async (p: Page) => {
  await boton(p, 'Empezar partida').click();
  await expect(p.locator('[data-turno]').first()).toBeAttached();
};

test('crear en dos toques, entrar con código, elegir casa, una partida rápida entera y otra', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  await cargarDado(ana);
  // Dos toques: «Crear sala» en el lobby y «Crear sala» con lo que viene marcado.
  const codigo = await crear(ana);
  await expect(ana.getByText('Rápido: unos 13 minutos entre 4')).toBeVisible();

  const beto = await persona({ sin3D: true });
  await beto.goto('ludo/#salas');
  await boton(beto, 'Entrar con código').click();
  await beto.getByLabel('Código de la sala').fill(codigo);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await expect(casa(beto, 'Lima: Beto (tú)')).toBeVisible();

  // Beto se cambia de casa; la elegida por Ana no se puede tomar.
  await casa(beto, 'Ámbar: libre').click();
  await expect(casa(ana, 'Ámbar: Beto')).toBeVisible();
  await expect(beto.getByRole('button', { name: /^Casa Celeste/ })).toHaveAttribute('aria-disabled', 'true');
  // Quien dirige lo mueve de vuelta.
  await casa(ana, 'Ámbar: Beto').click();
  await casa(ana, 'Lima: libre').click();
  await expect(casa(beto, 'Lima: Beto (tú)')).toBeVisible();

  await empezar(ana);
  await jugarHasta([ana, beto], () => final(ana).isVisible());
  for (const p of [ana, beto]) {
    await expect(final(p).getByRole('list', { name: 'Puestos' }).getByRole('listitem')).toHaveCount(2);
    const cerrar = boton(p, 'Cerrar');
    await expect(cerrar).toBeVisible();
    await cerrar.click();
  }
  await expect(boton(ana, 'Otra partida')).toBeEnabled();
  await foto(ana, 'final-390x780');
  await ana.setViewportSize(PC);
  await foto(ana, 'final-1366x768');

  // Al elegir parejas se ve quién va con quién, y quien dirige puede expulsar desde aquí.
  const parejas = (p: Page) => final(p).getByRole('list', { name: 'Parejas' });
  await expect(parejas(ana)).toHaveCount(0);
  await final(ana).getByText('Cambiar reglas').click();
  await ana.getByRole('radio', { name: 'En parejas' }).check();
  await expect(parejas(beto)).toContainText(/Celeste con Lima.+ y Beto/);
  await ana.setViewportSize(CELULAR);
  await parejas(ana).scrollIntoViewIfNeeded();
  await foto(ana, 'final-parejas-390x780');
  await ana.getByRole('radio', { name: 'Todos contra todos' }).check();
  await final(ana).getByText('Expulsar a alguien').click();
  await expect(boton(ana, 'Expulsar a Beto')).toBeVisible();
  await expect(final(beto).getByText('Expulsar a alguien')).toHaveCount(0);
  await ana.setViewportSize(PC);

  // Otra partida con los mismos colores.
  await boton(ana, 'Otra partida').click();
  await expect(final(beto)).toHaveCount(0);
  await expect.poll(async () => (await tirar(ana).count()) + (await tirar(beto).count())).toBe(1);
  await expect(ana.locator('[data-placa="2"]')).toContainText('Beto');
});

test('cuatro en parejas: se ve quién va con quién y se juegan varios turnos; la tele es el tablero', async ({ persona }) => {
  const tele = await persona({ pantalla: PC, sin3D });
  const codigo = await crear(tele, {
    ajustes: async (p) => {
      await p.getByRole('radio', { name: 'Esta pantalla es el tablero' }).check();
      await p.getByRole('radio', { name: 'En parejas' }).check();
      await sinLimite(p);
    },
  });
  const nombres = ['Ana', 'Beto', 'Caro', 'Dani'];
  const gente: Page[] = [];
  for (const nombre of nombres) {
    const p = await persona({ pantalla: CELULAR, sin3D: true });
    await entrar(p, codigo, nombre);
    gente.push(p);
    if (gente.length < 4) {
      await expect(tele.getByRole('status').filter({ hasText: 'para jugar en parejas' })).toContainText(`${4 - gente.length}`);
      await expect(boton(tele, 'Empezar partida')).toBeDisabled();
    }
  }
  await expect(tele.getByRole('listitem').filter({ hasText: 'Celeste con Lima' })).toContainText('Ana y Beto');
  await foto(gente[0]!, 'espera-parejas-390x780');
  await gente[0]!.getByRole('button', { name: /^Casa Celeste/ }).scrollIntoViewIfNeeded();
  await foto(gente[0]!, 'espera-parejas-casas-390x780');
  await tele.evaluate(() => scrollTo(0, 0));
  await casasEnteras(tele);
  await foto(tele, 'espera-parejas-1366x768');

  await empezar(tele);
  await expect(tirar(tele)).toHaveCount(0);
  const primero = Number(await turnoDe(tele));
  await jugarHasta([...gente], async () => Number(await turnoDe(tele)) >= primero + 8);
  await expect(tirar(tele)).toHaveCount(0);
  await expect(fichas(tele)).toHaveCount(0);
});

test('recargar sigue donde estaba, el relevo con el dado rodando y la chancla en las dos pantallas', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  await cargarDado(ana);
  const codigo = await crear(ana, { apodo: 'Ana', ajustes: sinLimite });
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  await entrar(beto, codigo, 'Beto');
  await foto(ana, 'espera-individual-390x780');
  await ana.getByRole('button', { name: /^Casa Celeste/ }).scrollIntoViewIfNeeded();
  await foto(ana, 'espera-individual-casas-390x780');
  await ana.setViewportSize(PC);
  await ana.evaluate(() => scrollTo(0, 0));
  await casasEnteras(ana);
  await foto(ana, 'espera-individual-1366x768');
  await ana.setViewportSize(CELULAR);
  await empezar(ana);

  // La chancla se ve en las dos; silenciada, solo en la de quien la lanza.
  const lanzar = async () => {
    await boton(ana, 'Lanzar algo').click();
    await boton(ana, 'Chancla para Beto').click();
  };
  const golpe = (p: Page) => p.locator('[data-golpe="0"]');
  await lanzar();
  await expect(golpe(ana)).toBeVisible();
  await expect(golpe(beto)).toBeVisible();
  await boton(beto, 'Emotes').click();
  await boton(beto, 'Silenciar emotes').click();
  await beto.keyboard.press('Escape');
  await expect(golpe(beto)).toHaveCount(0);
  await expect(golpe(ana)).toHaveCount(0);
  await lanzar();
  await expect(golpe(ana)).toBeVisible();
  await expect(golpe(beto)).toHaveCount(0);

  // Recargar no cambia de turno ni de asiento.
  await expect.poll(async () => (await tirar(ana).count()) + (await tirar(beto).count())).toBe(1);
  const antes = await turnoDe(beto);
  await beto.reload();
  await expect.poll(() => turnoDe(beto)).toBe(antes);
  await expect(beto.locator('[data-guion]')).toHaveAttribute('data-guion', 'libre');

  // Quien dirige cierra con el dado rodando: el número ya estaba guardado y la sala sigue.
  await jugarHasta([ana, beto], () => tirar(beto).isVisible());
  await tirar(beto).click();
  await expect(beto.locator('[data-guion]')).toHaveAttribute('data-guion', 'ocupado');
  await ana.close();
  await boton(beto, 'Menú de la sala').click();
  await expect(boton(beto, 'Cerrar sala')).toBeVisible({ timeout: 60_000 });
  await boton(beto, 'Volver al juego').click();
  // Ana ya no está: sus turnos los juega la sala y Beto sigue tirando.
  const relevado = Number(await turnoDe(beto));
  await jugarHasta([beto], async () => Number(await turnoDe(beto)) >= relevado + 3);
});

test('quien no juega pasa a automático y vuelve con «Aquí estoy»', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  await cargarDado(ana);
  const codigo = await crear(ana, { apodo: 'Ana' });
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  await entrar(beto, codigo, 'Beto');
  await empezar(ana);
  // Beto mira sin tocar: al tercer límite vencido juega solo.
  const aqui = boton(beto, 'Aquí estoy');
  await jugarHasta([ana], () => aqui.isVisible());
  await aqui.click();
  await expect(aqui).toHaveCount(0);
});

test('quien creó la sala expulsa desde el menú en plena partida', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  const codigo = await crear(ana, { apodo: 'Ana', ajustes: sinLimite });
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  await entrar(beto, codigo, 'Beto');
  await empezar(ana);

  await boton(beto, 'Menú de la sala').click();
  await expect(boton(beto, /^Expulsar/)).toHaveCount(0);
  await boton(beto, 'Volver al juego').click();

  await boton(ana, 'Menú de la sala').click();
  await foto(ana, 'menu-expulsar-390x780');
  await boton(ana, 'Expulsar a Beto').click();
  await boton(ana, 'Sí').click();
  await expect(beto.getByText('Quien creó la sala te sacó de ella.')).toBeVisible();
  // Con una sola persona la partida se detiene y se vuelve a la espera.
  await expect(boton(ana, 'Empezar partida')).toBeVisible();
});

test('con un solo celular no sale ninguna petición a Firebase ni a Google', async ({ page }) => {
  const malas: string[] = [];
  page.on('request', (r) => /firebase|google|gstatic|:9000\/|:9099\//i.test(r.url()) && malas.push(r.url()));
  page.on('websocket', (ws) => /:9000\//.test(ws.url()) && malas.push(ws.url()));
  await page.setViewportSize(CELULAR);
  await page.goto('ludo/');
  await expect(titulo(page, '¿Cómo quieren jugar?')).toBeVisible();
  // Las tarjetas entran con una animación: la foto espera a que termine.
  const asentado = () => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity));
  await asentado();
  await foto(page, 'selector-390x780');
  await page.setViewportSize(PC);
  await asentado();
  await foto(page, 'selector-1366x768');
  await page.getByRole('button', { name: /^Un solo celular al centro/ }).click();
  await boton(page, '¡Empezar!').click();
  await tirar(page).first().click();
  await expect(page.locator('[data-guion]').first()).toHaveAttribute('data-guion', 'libre');
  expect(malas).toEqual([]);
});

test('capturas de crear sala', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  await ana.goto('ludo/#salas');
  await boton(ana, 'Crear sala').click();
  await expect(titulo(ana, 'Crear sala')).toBeVisible();
  await foto(ana, 'crear-390x780');
  await ana.setViewportSize(PC);
  await foto(ana, 'crear-1366x768');
});
