// Entrar con Google, la cuenta, el relevo, retomar y dirigir desde otro equipo. Cuentas simuladas en el emulador.
import type { Page } from '@playwright/test';
import { boton, campo, crearSala, enSala, entrarPorEnlace, expect, irAlLobby, quieto, test } from './apoyo';
import { botonDeGoogle } from './cuentas-apoyo';

const ANA = { id: 'ana-prueba', nombre: 'Ana María Prueba' };
const BETO = { id: 'beto-prueba', nombre: 'Beto Prueba' };

const puerta = (p: Page) => p.getByRole('heading', { level: 1, name: 'Entra para jugar en salas' });
const menu = (p: Page) => p.getByRole('button', { name: /^Tu cuenta/ });
const jugadores = (p: Page, n: number) => expect(p.getByRole('heading', { name: `Jugadores (${n}/8)` })).toBeVisible();

/** Como quien cierra Chrome o pierde la pestaña: se va sin despedirse. */
async function matar(p: Page) {
  const cdp = await p.context().newCDPSession(p);
  void cdp.send('Page.crash').catch(() => {});
}

/** Hasta que el servidor nota que se fue, la sala figura abierta: con una máquina lenta tarda. */
const notarQueSeFue = (codigo: string) =>
  expect
    .poll(async () => (await fetch(`http://127.0.0.1:9000/salas/${codigo}/caida.json?ns=demo-zas-default-rtdb`, { headers: { Authorization: 'Bearer owner' } })).json())
    .not.toBeNull();

const ver = (p: Page, estado: 'hidden' | 'visible') =>
  p.evaluate((e) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => e });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => e === 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, estado);

async function fueraDesdeHace(codigo: string, ms: number) {
  const respuesta = await fetch(`http://127.0.0.1:9000/salas/${codigo}/caida.json?ns=demo-zas-default-rtdb`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: String(Date.now() - ms),
  });
  expect(respuesta.ok).toBe(true);
}

test('sin cuenta no se ve el lobby, y tras entrar se vuelve a la sala del enlace (CI1)', async ({ persona }) => {
  const ana = await persona({ cuenta: ANA });
  const codigo = await crearSala(ana, { apodo: 'Ana' });

  const beto = await persona({ cuenta: BETO, sinEntrar: true });
  const enlaces: string[] = [];
  beto.on('websocket', (ws) => ws.url().includes(':9000') && enlaces.push(ws.url()));
  for (const ruta of ['zas/#salas', 'bichos/', 'bichos/#sala=ABCDEF']) {
    await beto.goto(ruta);
    await expect(puerta(beto)).toBeVisible();
    await expect(beto.getByRole('button', { name: /Crear sala|Entrar con código|Solo mirar/ })).toHaveCount(0);
  }
  await beto.goto(`zas/#sala=${codigo}`);
  await expect(puerta(beto)).toBeFocused();
  await expect(beto.getByText(`Después de entrar vuelves a la sala ${codigo}.`)).toBeVisible();
  await expect(beto.getByText('Solo usamos tu nombre y tu foto, para que te reconozcan en la sala.')).toBeVisible();
  expect(enlaces, 'sin cuenta no se toca la base').toEqual([]);

  await botonDeGoogle(beto).click();
  await expect(beto.getByRole('heading', { level: 1, name: `Entrar a la sala ${codigo}` })).toBeVisible();
  // El apodo llega con el nombre de pila y se puede cambiar.
  await expect(beto.getByLabel('Tu apodo')).toHaveValue('Beto');
  await boton(beto, 'Entrar').click();
  await enSala(beto);
  // Las fotos, sin decir desde qué página, y en ningún lado el correo (CI2).
  const fotos = beto.getByRole('region', { name: /^Jugadores/ }).locator('img');
  await expect(fotos).toHaveCount(2);
  for (const foto of await fotos.all()) await expect(foto).toHaveAttribute('referrerpolicy', 'no-referrer');
  expect(await beto.locator('body').innerText()).not.toContain('@');

  // En otro juego la sesión sigue: ni puerta ni entrar otra vez.
  await beto.goto('bichos/');
  await expect(menu(beto)).toHaveText(/Beto/);
});

test('la puerta deja jugar en la mesa sin cuenta, y dice qué pasó si no se pudo entrar', async ({ persona }) => {
  const p = await persona({ sinEntrar: true });
  await p.goto('zas/#salas');
  await expect(botonDeGoogle(p)).toBeEnabled();
  await p.context().setOffline(true);
  await botonDeGoogle(p).click();
  await expect(p.getByRole('alert')).toContainText('No tienes internet');
  await p.context().setOffline(false);
  await p.context().route(/127\.0\.0\.1:9099.*signInWithIdp/, (ruta) => ruta.abort());
  // Un doble toque intenta una sola vez.
  await botonDeGoogle(p).dblclick();
  await expect(p.getByRole('alert')).toContainText(/No se completó la entrada|No tienes internet/);
  await expect(botonDeGoogle(p)).toBeEnabled();
  await p.getByRole('link', { name: 'Jugar en un solo celular, sin cuenta' }).click();
  await expect(p.getByRole('heading', { level: 1, name: 'En la mesa' })).toBeVisible();
});

test('dentro de otra app se explica cómo abrir el enlace, sin botón de Google (CI6)', async ({ persona }) => {
  const p = await persona({
    sinEntrar: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36 Instagram 400.0.0.0',
  });
  await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await p.goto('zas/#sala=ABCDEF');
  await expect(p.getByText('Aquí Google no te deja entrar. Abre este enlace en Chrome o Safari.')).toBeVisible();
  await expect(botonDeGoogle(p)).toHaveCount(0);
  await boton(p, 'Copiar enlace').click();
  await expect(p.getByText('Copiado')).toBeVisible();
  expect(await p.evaluate(() => navigator.clipboard.readText())).toBe(p.url());
});

test('el menú de la cuenta: cerrar sesión y borrarla, aunque Google pida entrar de nuevo (CI5)', async ({ persona }) => {
  const p = await persona({ cuenta: ANA, sinEntrar: true });
  await p.goto('bichos/');
  await botonDeGoogle(p).click();
  await menu(p).click();
  const dialogo = p.getByRole('dialog', { name: 'Tu cuenta' });
  await expect(dialogo).toContainText('Guardamos tu nombre y tu foto');
  await p.keyboard.press('Escape');
  await expect(menu(p)).toBeFocused();

  await menu(p).click();
  await boton(dialogo, 'Cerrar sesión').click();
  await boton(dialogo, 'No').click();
  await expect(boton(dialogo, 'Cerrar sesión')).toBeFocused();
  await boton(dialogo, 'Cerrar sesión').click();
  await boton(dialogo, 'Sí').click();
  await expect(puerta(p)).toBeVisible();

  await botonDeGoogle(p).click();
  let pedidas = 0;
  await p.context().route(/127\.0\.0\.1:9099.*accounts:delete/, (ruta) =>
    pedidas++
      ? ruta.continue()
      : ruta.fulfill({
          status: 400,
          headers: { 'access-control-allow-origin': '*' },
          json: { error: { code: 400, message: 'CREDENTIAL_TOO_OLD_LOGIN_AGAIN' } },
        }),
  );
  await menu(p).click();
  await boton(dialogo, 'Borrar mi cuenta').click();
  await boton(dialogo, 'Sí').click();
  await expect(dialogo.getByRole('alert')).toContainText('Google pide que entres otra vez');
  await boton(dialogo, 'Entrar con Google y borrar').click();
  await expect(puerta(p)).toBeVisible();
  await expect(p.getByText('Borramos tu cuenta del juego.')).toBeVisible();
  expect(pedidas).toBe(2);
});

test('relevo: otro dirige sin perder lo que escribía, los demás lo saben y quien dirigía vuelve a su asiento', async ({ persona }) => {
  const [ana, beto, caro] = [await persona({ ...quieto, cuenta: ANA }), await persona(quieto), await persona(quieto)];
  let cortada = false;
  const abiertas = new Set<() => void>();
  await ana.context().routeWebSocket(/:9000/, (ws) => {
    if (cortada) return void ws.close();
    const servidor = ws.connectToServer();
    abiertas.add(() => {
      void servidor.close();
      void ws.close();
    });
  });
  await ana.context().route(/127\.0\.0\.1:9000/, (ruta) => (cortada ? ruta.abort() : ruta.continue()));

  const codigo = await crearSala(ana, { apodo: 'Ana' });
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await entrarPorEnlace(caro, codigo, 'Caro');
  await jugadores(ana, 3);
  await boton(ana, 'Empezar partida').click();
  await expect(beto.getByRole('timer')).toBeVisible();
  const categoria = await beto.getByRole('heading', { level: 1 }).innerText();
  await campo(beto).fill('Borrador');

  cortada = true;
  for (const cerrar of abiertas) cerrar();
  // CR10: en menos de 10 s otro dirige, con la misma partida.
  await expect(beto.getByText('Ana salió. Ahora tu pantalla dirige la partida: déjala a la vista.')).toBeVisible({ timeout: 15_000 });
  await expect(caro.getByText('Ahora dirige Beto.')).toBeVisible({ timeout: 15_000 });
  await expect(campo(beto)).toHaveValue('Borrador');
  await expect(beto.getByRole('heading', { level: 1 })).toHaveText(categoria);
  await expect(boton(beto, 'Cerrar sala')).toBeVisible();

  cortada = false;
  await ana.evaluate(() => window.dispatchEvent(new Event('online')));
  // CR13: vuelve como jugadora, sin clave ni mandos de sala.
  await expect(ana.getByText('Beto siguió dirigiendo mientras no estabas. Estás en tu asiento.')).toBeVisible({ timeout: 40_000 });
  await expect(ana.getByRole('heading', { level: 1 })).toHaveText(categoria);
  await expect(boton(ana, 'Salir de la sala')).toBeVisible();
  await expect(boton(ana, 'Cerrar sala')).toHaveCount(0);
  await expect(ana.locator('[aria-labelledby="marcador"] li')).toHaveCount(3);
});

test('un celular oculto suelta la conexión a los 3 s y otro sigue; una PC no la suelta', async ({ persona }) => {
  const movil = { ...quieto, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
  const [ana, beto] = [await persona(movil), await persona(quieto)];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(beto.getByRole('timer')).toBeVisible();

  // Un vistazo corto no cambia nada.
  await ver(ana, 'hidden');
  await ana.waitForTimeout(1_000);
  await ver(ana, 'visible');
  await ana.waitForTimeout(3_500);
  await expect(beto.getByText('salió un momento', { exact: false })).toHaveCount(0);

  await ver(ana, 'hidden');
  await expect(beto.getByText('Ahora tu pantalla dirige la partida', { exact: false })).toBeVisible({ timeout: 25_000 });
  await ver(ana, 'visible');
  await expect(ana.getByText('Beto siguió dirigiendo', { exact: false })).toBeVisible({ timeout: 40_000 });

  // Beto, en una PC, sigue dirigiendo aunque su pestaña quede detrás.
  await ver(beto, 'hidden');
  await beto.waitForTimeout(5_000);
  await expect(ana.getByText('salió un momento', { exact: false })).toHaveCount(0);
});

test('cerrar el navegador a media partida y retomar 40 minutos después, desde otro equipo (CR14)', async ({ persona }) => {
  const [ana, beto] = [await persona({ ...quieto, cuenta: ANA }), await persona(quieto)];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(ana.getByRole('timer')).toBeVisible();
  const categoria = await ana.getByRole('heading', { level: 1 }).innerText();
  await beto.close();
  await expect(ana.getByText('Falta gente. La esperamos', { exact: false })).toBeVisible();
  await matar(ana);
  await notarQueSeFue(codigo);
  await fueraDesdeHace(codigo, 40 * 60_000);

  const tablet = await persona({ ...quieto, cuenta: ANA });
  await irAlLobby(tablet);
  const tarjeta = tablet.getByRole('region', { name: 'Tu sala' });
  await expect(tarjeta).toContainText(new RegExp(`Tu sala ${codigo} sigue guardada hasta las \\d`));
  await boton(tarjeta, 'Retomar').dblclick();
  await expect(tablet.getByRole('heading', { level: 1 })).toHaveText(categoria);
  await expect(boton(tablet, 'Cerrar sala')).toBeVisible();
  await expect(tablet).toHaveURL(new RegExp(`#sala=${codigo}$`));
});

test('la tarjeta se puede terminar, y la sala deja de existir', async ({ persona }) => {
  const [ana, beto] = [await persona({ ...quieto, cuenta: ANA }), await persona(quieto)];
  const codigo = await crearSala(ana);
  await matar(ana);
  const otro = await persona({ ...quieto, cuenta: ANA });
  await irAlLobby(otro);
  const tarjeta = otro.getByRole('region', { name: 'Tu sala' });
  await boton(tarjeta, 'Terminarla').click();
  await boton(tarjeta, 'Sí').click();
  await expect(tarjeta).toHaveCount(0);
  await expect(otro.getByRole('heading', { level: 1 })).toBeFocused();
  await entrarPorEnlace(beto, codigo, 'Beto');
  await expect(beto.getByRole('alert')).toContainText('No encontramos esa sala');
});

test('la misma cuenta en otro equipo: ofrece dirigir desde allí en vez de un error', async ({ persona }) => {
  const [ana, beto] = [await persona({ ...quieto, cuenta: ANA }), await persona(quieto)];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);

  const tablet = await persona({ ...quieto, cuenta: ANA });
  await tablet.goto(`zas/#sala=${codigo}`);
  await expect(tablet.getByRole('region', { name: 'Tu sala' })).toContainText('abierta en otro equipo o pestaña');
  // Sin mirar la tarjeta, escribiendo el apodo.
  await tablet.getByLabel('Tu apodo').fill('Ana');
  await boton(tablet, 'Entrar').click();
  await expect(tablet.getByRole('heading', { level: 1, name: 'Ya estás en esta sala' })).toBeFocused();
  await boton(tablet, 'Dirigir desde aquí').click();
  await expect(boton(tablet, 'Cerrar sala')).toBeVisible();
  await jugadores(tablet, 2);
  await enSala(beto);
  // El equipo de antes puede recuperarla cuando quiera, y no la recupera solo.
  await expect(boton(ana, 'Dirigir desde aquí')).toBeVisible({ timeout: 40_000 });
  await ana.reload();
  await expect(boton(tablet, 'Cerrar sala')).toBeVisible();
  await expect(boton(ana, 'Dirigir desde aquí').first()).toBeVisible({ timeout: 40_000 });
});

test('un invitado que entra desde otro equipo va al mismo asiento (CI3)', async ({ persona }) => {
  const [ana, beto] = [await persona(quieto), await persona({ ...quieto, cuenta: BETO })];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  const otro = await persona({ ...quieto, cuenta: BETO });
  await entrarPorEnlace(otro, codigo, 'Otro nombre');
  await enSala(otro);
  await jugadores(ana, 2);
  await expect(ana.getByText('Otro nombre')).toHaveCount(0);
  await expect(beto.getByRole('alert')).toContainText('Seguiste en otro equipo o pestaña');
});

test('en un juego que pregunta, nadie dirige sin aceptar (CR17), y una foto ajena no se pide (CI4)', async ({ persona }) => {
  const p = await persona({ sinEntrar: true });
  await p.goto('tests/navegador/banco/pide.html');
  await expect(p.getByRole('alert')).toHaveText('Ana salió. ¿Quieres cantar tú?');
  await expect(boton(p, /^Esperar: 9:\d\d/)).toBeVisible();
  await p.waitForTimeout(600);
  await expect(p.locator('body')).not.toHaveAttribute('data-aceptado');
  await boton(p, 'Cantar yo').dblclick();
  await expect(p.locator('body')).toHaveAttribute('data-aceptado', '1');
  await boton(p, /^Esperar:/).click();
  await expect(p.getByText(/Ana salió un momento\. La sala espera: 9:\d\d/)).toBeVisible();
  await expect(boton(p, 'Salir')).toBeFocused();
  await expect(p.getByText('Z', { exact: true })).toBeVisible();
  await expect(p.locator('img')).toHaveCount(0);
});

test('la sesión cerrada en otra pestaña pide volver a entrar, avisando antes qué pasa con la sala', async ({ persona }) => {
  // Sin el ayudante que entra solo: la puerta se mira y se cruza a mano.
  const ana = await persona({ ...quieto, cuenta: ANA, sinEntrar: true });
  const beto = await persona(quieto);
  await ana.goto('zas/#salas');
  await botonDeGoogle(ana).click();
  await expect(boton(ana, 'Crear sala')).toBeVisible();
  const codigo = await crearSala(ana, { apodo: 'Ana' });
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);

  const otra = await ana.context().newPage();
  await irAlLobby(otra);
  await menu(otra).click();
  const dialogo = otra.getByRole('dialog', { name: 'Tu cuenta' });
  await boton(dialogo, 'Cerrar sesión').click();
  await expect(dialogo).toContainText(`Tu sala ${codigo} está abierta en otra pestaña u otro equipo`);
  await boton(dialogo, 'Sí').click();

  await expect(ana.getByRole('heading', { name: 'Entra con tu cuenta para volver' })).toBeVisible();
  await botonDeGoogle(ana).click();
  await expect(boton(ana, 'Cerrar sala')).toBeVisible();
});

test('borrar la cuenta con la entrada vieja no toca la sala hasta poder borrarla', async ({ persona }) => {
  const ana = await persona({ ...quieto, cuenta: ANA });
  const codigo = await crearSala(ana, { apodo: 'Ana' });
  await matar(ana);
  await notarQueSeFue(codigo);

  const otra = await persona({ ...quieto, cuenta: ANA });
  await irAlLobby(otra);
  const tarjeta = otra.getByRole('region', { name: 'Tu sala' });
  await expect(tarjeta).toContainText('guardada');
  // El emulador no firma: se atrasa la hora en que se entró.
  const renovar = /127\.0\.0\.1:9099\/securetoken/;
  await otra.context().route(renovar, async (ruta) => {
    const respuesta = await ruta.fetch();
    const json = await respuesta.json();
    const [cabeza, cuerpo, firma] = (json.id_token as string).split('.');
    const datos = JSON.parse(Buffer.from(cuerpo!, 'base64url').toString());
    datos.auth_time -= 3_600;
    json.id_token = json.access_token = [cabeza, Buffer.from(JSON.stringify(datos)).toString('base64url'), firma].join('.');
    await ruta.fulfill({ response: respuesta, json });
  });
  await menu(otra).click();
  const dialogo = otra.getByRole('dialog', { name: 'Tu cuenta' });
  await boton(dialogo, 'Borrar mi cuenta').click();
  await boton(dialogo, 'Sí').click();
  await expect(dialogo.getByRole('alert')).toContainText('Google pide que entres otra vez');
  await boton(dialogo, 'Cerrar').click();
  await otra.context().unroute(renovar);
  await otra.reload();
  await expect(tarjeta).toContainText(codigo);
});
