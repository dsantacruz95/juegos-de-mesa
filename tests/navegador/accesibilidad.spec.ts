import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { boton, campo, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, irAlLobby, quieto, test } from './apoyo';

async function sinFallosGraves(p: Page, pantalla: string) {
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  const graves = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), pantalla).toEqual([]);
}

const sinDesplazamientoHorizontal = async (p: Page) =>
  expect(await p.evaluate(() => [...document.querySelectorAll('html, main')].every((e) => e.scrollWidth <= e.clientWidth))).toBe(
    true,
  );

/** Entero dentro de lo visible, sin desplazarse. Tras cambiar el alto, la página tarda un instante en acomodarse. */
const aLaVista = (p: Page, que: ReturnType<Page['locator']>) =>
  expect(async () => {
    const caja = (await que.boundingBox({ timeout: 1_000 }))!;
    const vista = p.viewportSize()!;
    expect(caja.x).toBeGreaterThanOrEqual(0);
    expect(caja.y).toBeGreaterThanOrEqual(0);
    expect(caja.x + caja.width).toBeLessThanOrEqual(vista.width);
    expect(caja.y + caja.height).toBeLessThanOrEqual(vista.height);
  }).toPass({ timeout: 5_000 });

test('celular de 360 px, con y sin teclado, y movimiento reducido', async ({ persona }) => {
  const movil = { viewport: { width: 360, height: 640 }, hasTouch: true, reducedMotion: 'reduce' as const };
  const [ana, beto] = [await persona(), await persona(movil)];
  await beto.goto('');
  await sinDesplazamientoHorizontal(beto);
  await sinFallosGraves(beto, 'portada');

  const codigo = await crearSala(ana, { titulo: 'Un título bien largo de sala', apodo: 'Anastasia Belén' });
  await irAlLobby(beto);
  await expect(beto.getByText('Un título bien largo de sala')).toBeVisible();
  await sinDesplazamientoHorizontal(beto);
  await sinFallosGraves(beto, 'lobby');
  await boton(beto, 'Crear sala').click();
  await sinFallosGraves(beto, 'crear');

  await entrarPorEnlace(beto, codigo, 'Maximiliano Ruiz');
  await enSala(beto);
  await sinDesplazamientoHorizontal(beto);
  await sinFallosGraves(beto, 'sala de espera');
  await sinFallosGraves(ana, 'sala de espera del anfitrión');

  await boton(ana, 'Empezar partida').click();
  const paginas = [ana, beto];
  let turno = await deQuienEsElTurno(paginas);
  if (turno === ana) {
    await escribir(ana, 'Ardilla');
    turno = await deQuienEsElTurno([beto]);
  }
  await sinDesplazamientoHorizontal(beto);
  await sinFallosGraves(beto, 'partida');

  for (const alto of [640, 300]) {
    await beto.setViewportSize({ width: 360, height: alto });
    await campo(beto).focus();
    await sinDesplazamientoHorizontal(beto);
    await aLaVista(beto, beto.getByRole('heading', { level: 1 }));
    await aLaVista(beto, beto.getByRole('timer'));
    await aLaVista(beto, beto.getByRole('list', { name: 'Letras del disco' }));
    await aLaVista(beto, campo(beto));
    await aLaVista(beto, boton(beto, 'Enviar'));
  }
  await sinFallosGraves(beto, 'partida compacta');
  expect(await beto.getByRole('timer').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');

  await escribir(beto, 'Delfín');
  await ana.setViewportSize({ width: 360, height: 300 });
  await ana.getByRole('button', { name: /Impugnar «Delfín»/ }).click();
  await aLaVista(ana, ana.getByText('¿Vale «Delfín»?').or(ana.getByText('Se vota «Delfín»')));
  await expect(beto.getByText('Votan tu «Delfín»')).toBeVisible();
  await aLaVista(beto, campo(beto));
  await sinFallosGraves(beto, 'votación');
  await sinFallosGraves(ana, 'votación compacta');
});

test('solo con teclado: crear, entrar, jugar e impugnar', async ({ persona }) => {
  const [ana, beto] = [await persona(quieto), await persona(quieto)];
  const tabHasta = async (p: Page, destino: ReturnType<Page['locator']>) => {
    for (let i = 0; i < 40; i++) {
      if (await destino.evaluate((e) => e === document.activeElement, null, { timeout: 1_000 }).catch(() => false)) return;
      await p.keyboard.press('Tab');
    }
    throw new Error('No se llega con el teclado');
  };
  const pulsar = async (p: Page, destino: ReturnType<Page['locator']>) => {
    await tabHasta(p, destino);
    await p.keyboard.press('Enter');
  };

  await irAlLobby(ana);
  await pulsar(ana, boton(ana, 'Crear sala'));
  await expect(ana.getByRole('heading', { name: 'Crear sala' })).toBeFocused();
  await tabHasta(ana, ana.getByLabel('Título de la sala'));
  await ana.keyboard.type('Teclado');
  await tabHasta(ana, ana.getByLabel('Tu apodo'));
  await ana.keyboard.type('Ana');
  await ana.keyboard.press('Enter');
  await expect(ana.getByRole('heading', { name: 'Teclado' })).toBeFocused();
  const codigo = (await ana.locator('strong').first().innerText()).trim();

  await beto.goto(`zas/#sala=${codigo}`);
  await tabHasta(beto, beto.getByLabel('Tu apodo'));
  await beto.keyboard.type('Beto');
  await beto.keyboard.press('Enter');
  await enSala(beto);
  await pulsar(ana, boton(ana, 'Empezar partida'));

  const turno = await deQuienEsElTurno([ana, beto]);
  const otro = turno === ana ? beto : ana;
  await tabHasta(turno, campo(turno));
  await turno.keyboard.type('Erizo');
  await turno.keyboard.press('Enter');
  await pulsar(otro, otro.getByRole('button', { name: /Impugnar «Erizo»/ }));
  // El voto se activa a los 500 ms.
  await expect(boton(otro, 'No vale')).toBeEnabled();
  await pulsar(otro, boton(otro, 'No vale'));
  await expect(turno.getByText('¡Tu turno! (reintento)')).toBeVisible();
  await expect(turno.getByRole('status').filter({ hasText: /Tu turno, \d+ segundos/ })).toBeAttached();
});
