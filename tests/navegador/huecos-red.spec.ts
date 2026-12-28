import { boton, expect, irAlLobby, test } from './apoyo';

test('CA23: quien no logra conectarse al unirse recibe la sugerencia de cambiar de red', async ({ persona }) => {
  const p = await persona();
  await irAlLobby(p);
  await expect(boton(p, 'Crear sala')).toBeVisible();
  await p.context().route(/127\.0\.0\.1:(9000|9099)/, (ruta) => ruta.abort());
  await p.context().routeWebSocket(/:9000/, (ws) => void ws.close());
  // De cero: cambiar solo el enlace dejaría viva la conexión que el lobby pudo haber abierto ya.
  await p.goto('about:blank');
  await p.goto('zas/#sala=ABCDEF');
  await p.getByLabel('Tu apodo').fill('Beto');
  const desde = Date.now();
  await boton(p, 'Entrar').click();
  await expect(p.getByRole('button', { name: 'Volver a intentar' })).toBeVisible({ timeout: 40_000 });
  console.log('error al unirse tras ms', Date.now() - desde, (await p.locator('main').innerText()).replace(/\n/g, ' | '));
  await expect(p.getByText(/otra red/)).toBeVisible({ timeout: 500 });
});
