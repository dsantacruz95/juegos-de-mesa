// Trivia con salas de verdad contra los emuladores: `npm run test:trivia-salas`.
// Las reglas se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan, y que nada se filtre.
import type { Page } from '@playwright/test';

import { BANCO } from '../../src/juegos/trivia/preguntas';
import type { Pregunta } from '../../src/juegos/trivia/preguntas/tipos';
import { boton, codigoDe, expect, foto, test } from '../bingo/sala-apoyo';

const PC = { width: 1366, height: 768 };
const TELE = { width: 1920, height: 1080 };
const CELULAR = { width: 390, height: 780 };
/** Quien crea la sala la ve en 3D, menos en GitHub, que no tiene tarjeta gráfica; los demás, siempre dibujada. */
const sin3D = !!process.env.GITHUB_ACTIONS;

const TODAS = new Map<string, Pregunta>(Object.values(BANCO).flatMap((lista) => lista.map((p) => [p.texto, p] as const)));
const opciones = (p: Page) => p.getByRole('list', { name: 'Opciones' });
const enunciado = (p: Page) => p.locator('main h2').first();
const fase = (p: Page) => p.locator('main').getAttribute('data-fase');
const enFase = (p: Page, cual: string) => expect(p.locator('main')).toHaveAttribute('data-fase', cual, { timeout: 30_000 });

/** La pregunta que se lee en esa pantalla, con su respuesta sacada del banco. */
async function leida(p: Page): Promise<Pregunta> {
  await expect(opciones(p)).toBeVisible({ timeout: 30_000 });
  return TODAS.get((await enunciado(p).innerText()).trim())!;
}
async function responder(p: Page, bien: boolean) {
  const { correcta, malas } = await leida(p);
  await opciones(p).getByRole('button', { name: bien ? correcta : malas[0], exact: false }).first().click();
}

/** Hasta que se lea una pregunta: gira y elige quien tenga que hacerlo. */
async function hastaPregunta(gente: Page[]) {
  await expect(async () => {
    for (const p of gente) {
      for (const b of [boton(p, '¡Girar!'), p.locator('main section li button').first()]) {
        if (await b.isVisible()) await b.click({ timeout: 1_000 }).catch(() => {});
      }
    }
    expect(await fase(gente[0]!)).toBe('pregunta');
  }).toPass({ timeout: 60_000, intervals: [250] });
}

async function crear(p: Page, { apodo, ajustes }: { apodo?: string; ajustes?: (p: Page) => Promise<unknown> } = {}) {
  await p.goto('trivia/#salas');
  await boton(p, 'Crear sala').click();
  if (apodo) await p.getByLabel('Tu apodo').fill(apodo);
  await ajustes?.(p);
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('region', { name: 'Invitar' })).toBeVisible();
  return codigoDe(p);
}

async function entrar(p: Page, codigo: string, apodo: string) {
  await p.goto(`trivia/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
  await expect(p.getByRole('heading', { name: /^Jugadores|^Pregunta/ }).first()).toBeVisible();
}

/** Lo que le llega de la red a esa pantalla, y si pidió el archivo de las preguntas. */
function escuchar(p: Page) {
  const oido = { tramas: '', banco: false };
  p.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => void (oido.tramas += payload.toString())));
  p.on('request', (r) => void (oido.banco ||= /trivia\/preguntas\/(index|peru|cine)/.test(r.url())));
  return oido;
}
/** Como viaja: dentro de un texto en JSON, con sus comillas y tildes escapadas o no. */
const dicho = (tramas: string, texto: string) => tramas.includes(texto) || tramas.includes(JSON.stringify(texto).slice(1, -1));

test('crear en dos toques, entrar con código, jugar hasta el primer personaje, terminar y otra partida', async ({ persona }) => {
  test.setTimeout(300_000);
  const ana = await persona({ pantalla: CELULAR, sin3D });
  const codigo = await crear(ana);
  await foto(ana, 'espera-390x780');
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  await beto.goto('trivia/#salas');
  await boton(beto, 'Entrar con código').click();
  await beto.getByLabel('Código de la sala').fill(codigo);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('heading', { name: 'Jugadores (2/20)' })).toBeVisible();
  await boton(ana, 'Empezar partida').click();

  // La ruleta para en lo mismo para las dos, y es la materia de la pregunta.
  for (const p of [ana, beto]) if (await boton(p, '¡Girar!').isVisible()) await boton(p, '¡Girar!').click();
  const paro = (p: Page) => p.locator('[data-paro]').getAttribute('data-paro', { timeout: 30_000 });
  const [una, otra] = await Promise.all([paro(ana), paro(beto)]);
  expect(una).toBe(otra);

  // Ana acierta todo hasta llevarse un personaje; Beto falla.
  const premio = ana.getByRole('heading', { name: /^¡Te llevaste a / });
  for (let ronda = 0; ronda < 12 && !(await premio.isVisible()); ronda++) {
    await hastaPregunta([ana, beto]);
    await Promise.all([responder(ana, true), responder(beto, false)]);
    await enFase(ana, 'resultado');
    await enFase(beto, 'resultado');
    if (!(await premio.isVisible())) await expect(ana.locator('main')).not.toHaveAttribute('data-fase', 'resultado', { timeout: 20_000 });
  }
  await expect(premio).toBeVisible();
  await foto(ana, 'personaje-390x780');
  await expect(beto.getByRole('heading', { name: /se llevó a / })).toBeVisible();

  await boton(ana, 'Menú de la sala').click();
  await boton(ana, 'Terminar partida').click();
  await boton(ana, 'Sí').click();
  for (const p of [ana, beto]) await boton(p, 'Cerrar').click();
  await expect(beto.getByRole('list', { name: 'Posiciones' }).getByRole('listitem').nth(1)).toContainText('Beto');
  await foto(ana, 'final-390x780');
  await boton(ana, 'Otra partida').click();
  await expect(beto.getByRole('heading', { name: 'Pregunta 1' })).toBeVisible();
});

test('la tele es el tablero, por equipos, y la respuesta no llega a nadie antes del resultado', async ({ persona }) => {
  const tele = await persona({ pantalla: TELE, sin3D });
  const codigo = await crear(tele, {
    ajustes: async (p) => {
      await p.getByRole('radio', { name: /^Esta pantalla es el tablero/ }).check();
      await p.getByRole('radio', { name: /^2 equipos/ }).check();
      await p.getByRole('radio', { name: /^30 segundos/ }).check();
    },
  });
  const [ana, beto, caro, dani] = [await persona({ pantalla: CELULAR, sin3D: true }), await persona({ pantalla: CELULAR, sin3D: true }), await persona({ pantalla: PC, sin3D: true }), await persona({ sin3D: true })];
  const oidos = [ana, beto, caro, dani].map(escuchar);
  await entrar(ana, codigo, 'Ana');
  await expect(tele.getByText('Faltan jugadores: se necesitan al menos 2.')).toBeVisible();
  await entrar(beto, codigo, 'Beto');
  await entrar(caro, codigo, 'Caro');
  await entrar(dani, codigo, 'Dani');
  await expect(tele.getByRole('heading', { name: /^Los Causas \(2\)/ })).toBeVisible();
  await foto(tele, 'espera-equipos-1920x1080');
  await boton(tele, 'Empezar partida').click();

  await hastaPregunta([tele, ana, beto, caro, dani]);
  const pregunta = await leida(tele);
  await expect(opciones(tele).getByRole('button')).toHaveCount(0);
  await foto(tele, 'pregunta-1920x1080');
  await foto(caro, 'pregunta-1366x768');
  await foto(ana, 'pregunta-390x780');
  // Ana y Caro van juntas: cada una ve el voto de la otra, y Beto no.
  await responder(ana, true);
  await expect(opciones(caro).locator('[class*="votos"] > *')).toHaveCount(1);
  await responder(caro, true);
  await expect(opciones(beto).locator('[class*="votos"] > *')).toHaveCount(0);
  await expect(beto.getByText('Respondieron 2 de 4')).toBeVisible();
  for (const { tramas, banco } of oidos) {
    // Leyeron la pregunta por la red, sin nada que diga cuál es la buena, y sin bajar las demás.
    expect(dicho(tramas, pregunta.texto)).toBe(true);
    expect(tramas).not.toMatch(/correcta/);
    if (pregunta.dato) expect(dicho(tramas, pregunta.dato)).toBe(false);
    expect(banco).toBe(false);
  }
  await responder(beto, false);
  await responder(dani, false);
  await enFase(tele, 'resultado');
  await expect(tele.getByText('Acertó 1 de 2')).toBeVisible();
  await foto(tele, 'resultado-1920x1080');
  await foto(caro, 'resultado-1366x768');
  await expect.poll(() => /correcta/.test(oidos[1]!.tramas)).toBe(true);
});

test('recargar conserva la respuesta, y si se va quien dirige otra persona sigue con la misma pregunta', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  const codigo = await crear(ana, { apodo: 'Ana', ajustes: (p) => p.getByRole('radio', { name: /^30 segundos/ }).check() });
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  const caro = await persona({ pantalla: CELULAR, sin3D: true });
  const oido = escuchar(beto);
  await entrar(beto, codigo, 'Beto');
  await entrar(caro, codigo, 'Caro');
  await boton(ana, 'Empezar partida').click();
  await hastaPregunta([ana, beto, caro]);

  const { texto } = await leida(beto);
  const letras = await opciones(beto).getByRole('button').allInnerTexts();
  await responder(beto, true);
  await expect(ana.getByText('Respondieron 1 de 3')).toBeVisible();
  await beto.reload();
  await expect(opciones(beto).locator('[data-mia]')).toHaveCount(1);
  expect((await leida(beto)).texto).toBe(texto);
  expect(oido.banco).toBe(false);

  await ana.close();
  // Alguien de los dos toma la sala: baja las preguntas y todo sigue como estaba.
  const dirige = async () => {
    for (const p of [beto, caro]) {
      if (await boton(p, 'Cerrar sala').isVisible()) return p;
      if (await boton(p, 'Menú de la sala').isVisible() && !(await p.getByRole('dialog').isVisible())) await boton(p, 'Menú de la sala').click({ timeout: 1_000 }).catch(() => {});
    }
    return null;
  };
  await expect.poll(async () => !!(await dirige()), { timeout: 60_000 }).toBe(true);
  for (const p of [beto, caro]) if (await p.getByRole('dialog').isVisible()) await p.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click();
  if ((await fase(beto)) === 'pregunta') {
    expect((await leida(beto)).texto).toBe(texto);
    expect(await opciones(beto).getByRole('button').allInnerTexts()).toEqual(letras);
  }
  // Y se juega otra ronda sin Ana.
  if ((await fase(caro)) === 'pregunta') await responder(caro, false).catch(() => {});
  await expect(beto.locator('main')).not.toHaveAttribute('data-fase', 'pregunta', { timeout: 60_000 });
  await hastaPregunta([beto, caro]);
  const nueva = await leida(beto);
  expect(nueva.texto).not.toBe(texto);
  await Promise.all([responder(beto, true), responder(caro, true)]);
  await enFase(beto, 'resultado');
  await expect(beto.getByText(/^Acertaron 2 de /)).toBeVisible();
});

test('quien llega a media partida juega desde la siguiente pregunta, y quien creó la sala puede expulsar', async ({ persona }) => {
  const ana = await persona({ pantalla: CELULAR, sin3D });
  const codigo = await crear(ana, { apodo: 'Ana' });
  const beto = await persona({ pantalla: CELULAR, sin3D: true });
  await entrar(beto, codigo, 'Beto');
  await boton(ana, 'Empezar partida').click();
  await hastaPregunta([ana, beto]);
  const caro = await persona({ pantalla: CELULAR, sin3D: true });
  await entrar(caro, codigo, 'Caro');
  if ((await fase(caro)) === 'pregunta') {
    await expect(caro.getByText('Entras en la siguiente pregunta.')).toBeVisible();
    await expect(opciones(caro).getByRole('button')).toHaveCount(0);
  }
  await responder(ana, true).catch(() => {});
  await responder(beto, true).catch(() => {});
  await expect(ana.locator('main')).not.toHaveAttribute('data-fase', 'pregunta', { timeout: 40_000 });
  await hastaPregunta([ana, beto, caro]);
  await expect(opciones(caro).getByRole('button')).toHaveCount(4);

  await boton(ana, 'Menú de la sala').click();
  await ana.getByText(/^Personas \(3\/20\)/).click();
  await foto(ana, 'menu-390x780');
  await boton(ana, 'Expulsar a Caro').click();
  await boton(ana, 'Sí').click();
  await expect(caro.getByText('Quien creó la sala te sacó de ella.')).toBeVisible();
});
