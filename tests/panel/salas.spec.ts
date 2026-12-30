// De una sala de verdad al panel, contra los emuladores: lo que se juega se cuenta, y contar no se nota.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { boton, codigoDe, expect, test, titulo } from '../bingo/sala-apoyo';

const PC = { width: 1366, height: 768 };
const REGLAS = readFileSync('database.rules.json', 'utf8');

/** La base del emulador, sin reglas. */
async function base(ruta: string, metodo = 'GET', cuerpo?: string) {
  const r = await fetch(`http://127.0.0.1:9000/${ruta}.json?ns=demo-zas-default-rtdb`, { method: metodo, headers: { Authorization: 'Bearer owner' }, body: cuerpo });
  expect(r.ok, `${metodo} ${ruta}`).toBe(true);
  return r.json();
}
// Cada una juega una partida entera.
test.setTimeout(400_000);
test.beforeEach(() => base('', 'DELETE'));
test.afterAll(() => base('.settings/rules', 'PUT', REGLAS));

async function crear(p: Page) {
  await p.goto('ludo/#salas');
  await boton(p, 'Crear sala').click();
  await p.getByLabel('Tu apodo').fill('Ana');
  await p.getByRole('radio', { name: 'Sin límite' }).check();
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('region', { name: 'Invitar' })).toBeVisible();
  return codigoDe(p);
}
async function entrar(p: Page, codigo: string) {
  await p.goto(`ludo/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill('Beto');
  await boton(p, 'Entrar').click();
  await expect(p.getByRole('heading', { name: /^Jugadores/ }).first()).toBeVisible();
}
const enPartida = (p: Page) => expect(p.locator('[data-turno]').first()).toBeAttached();
const final = (p: Page) => p.locator('dialog[aria-labelledby="titulo-final"]');

/** El dado de quien dirige sale de una tanda alta: la partida no se eterniza. */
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

async function jugarHastaElFinal(paginas: Page[]) {
  while (!(await final(paginas[0]!).isVisible())) {
    let toco = false;
    for (const p of paginas) {
      for (const algo of [p.locator('[data-ficha]').first(), boton(p, 'Tirar el dado')]) {
        // Puede irse entre mirarlo y tocarlo.
        if (!toco && (await algo.isVisible())) toco = await algo.click({ timeout: 2_000 }).then(() => true, () => false);
      }
    }
    if (!toco) await paginas[0]!.waitForTimeout(150);
  }
  for (const p of paginas) await expect(final(p)).toBeVisible();
}

test('la dueña se anota, y ve la sala, la partida, su final y el cierre', async ({ persona }) => {
  const dueña = await persona({ pantalla: PC, sin3D: true, cuenta: { id: 'dueña', nombre: 'Gina' } });
  await dueña.goto('panel/');
  await expect(titulo(dueña, 'Este panel no es para ti')).toBeVisible();
  await dueña.getByText('Soy quien lleva los juegos').click();
  const uid = await dueña.locator('code').innerText();
  await base(`duenos/${uid}`, 'PUT', 'true');
  await boton(dueña, 'Volver a cargar').click();
  await expect(titulo(dueña, 'Panel de juegos')).toBeVisible();
  await expect(dueña.getByText('No hay ninguna sala abierta.')).toBeVisible();
  await expect(dueña.getByText('Todavía no hay partidas en estos 30 días.')).toBeVisible();

  const ana = await persona({ sin3D: true, cuenta: { id: 'ana', nombre: 'Ana Flores' } });
  await cargarDado(ana);
  const codigo = await crear(ana);
  await expect(dueña.getByText('personas en 0 salas · 1 más esperando en 1 sala')).toBeVisible();
  const beto = await persona({ sin3D: true, cuenta: { id: 'beto', nombre: 'Beto Ruiz' } });
  await entrar(beto, codigo);
  await boton(ana, 'Empezar partida').click();
  await enPartida(beto);
  await expect(dueña.getByText('personas en 1 sala', { exact: true })).toBeVisible({ timeout: 40_000 });
  await expect(dueña.getByRole('row', { name: /^Ludo/ })).toBeVisible();
  await expect(dueña.getByText('Ludo en modo rápido')).toBeVisible();

  // Nada de lo contado dice quién ni en qué sala.
  const contado = JSON.stringify(await base('metricas/partidas'));
  expect(contado).not.toMatch(new RegExp(`Ana|Beto|Flores|${codigo}`));
  expect(Object.values(await base('metricas/partidas'))).toEqual([{ j: 'ludo', n: 2, i: expect.any(Number), o: 'r' }]);

  // Al recargar, quien dirige sigue la misma partida: no se cuenta dos veces.
  await ana.reload();
  await enPartida(ana);

  await jugarHastaElFinal([ana, beto]);
  await expect(dueña.getByRole('row', { name: /^Ludo.*100 %$/ })).toBeVisible({ timeout: 40_000 });
  await expect(dueña.getByText('personas en 0 salas · 2 más esperando en 1 sala')).toBeVisible({ timeout: 40_000 });
  const partidas = Object.values<{ i: number; f: number }>(await base('metricas/partidas'));
  expect(partidas).toHaveLength(1);
  expect(partidas[0]!.f).toBeGreaterThan(partidas[0]!.i);

  // Otra cuenta sigue sin verlo.
  await beto.goto('panel/');
  await expect(titulo(beto, 'Este panel no es para ti')).toBeVisible();

  await final(ana).getByRole('button', { name: 'Cerrar sala' }).click();
  await final(ana).getByRole('button', { name: 'Sí', exact: true }).click();
  await expect(dueña.getByText('No hay ninguna sala abierta.')).toBeVisible();
  expect(await base('metricas/ahora')).toBeNull();
});

test('con las reglas de antes se juega igual y no sale ningún aviso', async ({ persona }) => {
  const antes = JSON.parse(REGLAS);
  delete antes.rules.metricas;
  delete antes.rules.duenos;
  delete antes.rules.limites.$uid.ficha;
  await base('.settings/rules', 'PUT', JSON.stringify(antes));
  const ana = await persona({ sin3D: true });
  await cargarDado(ana);
  const codigo = await crear(ana);
  const beto = await persona({ sin3D: true });
  await entrar(beto, codigo);
  await boton(ana, 'Empezar partida').click();
  await enPartida(ana);
  await enPartida(beto);
  // Pasa de sobra lo que tarda en rendirse.
  await ana.waitForTimeout(35_000);
  for (const p of [ana, beto]) await expect(p.getByRole('alert')).toHaveCount(0);
  await jugarHastaElFinal([ana, beto]);
  expect(await base('metricas')).toBeNull();

  const dueña = await persona({ pantalla: PC, sin3D: true });
  await dueña.goto('panel/');
  await expect(titulo(dueña, 'Este panel no es para ti')).toBeVisible();
});
