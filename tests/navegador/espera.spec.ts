// La sala en pausa: quien dirige sale, vuelve tarde o no vuelve.
import type { Page } from '@playwright/test';
import { boton, crearSala, enSala, entrarPorEnlace, expect, quieto, test } from './apoyo';

/** Deja a una persona sin base sin tocar su pantalla: se cierran sus conexiones y no puede abrir otras. */
async function conCorte(p: Page) {
  let cortada = false;
  const abiertas = new Set<() => void>();
  await p.context().routeWebSocket(/:9000/, (ws) => {
    if (cortada) return void ws.close();
    const servidor = ws.connectToServer();
    abiertas.add(() => {
      void servidor.close();
      void ws.close();
    });
  });
  // Sin WebSocket, la base probaría con peticiones largas.
  await p.context().route(/127\.0\.0\.1:9000/, (ruta) => (cortada ? ruta.abort() : ruta.continue()));
  return {
    cortar() {
      cortada = true;
      for (const cerrar of abiertas) cerrar();
      abiertas.clear();
    },
    async volver() {
      cortada = false;
      // Sin esto, la base espera su propio reintento, cada vez más largo.
      await p.evaluate(() => window.dispatchEvent(new Event('online')));
    },
  };
}

/** Las conexiones con la base que una persona tiene abiertas. */
function conexiones(p: Page): Set<unknown> {
  const abiertas = new Set<unknown>();
  p.on('websocket', (ws) => {
    if (!ws.url().includes(':9000')) return;
    abiertas.add(ws);
    ws.on('close', () => abiertas.delete(ws));
  });
  return abiertas;
}

/** Como si quien dirige llevara `ms` fuera. */
async function fueraDesdeHace(codigo: string, ms: number) {
  const respuesta = await fetch(`http://127.0.0.1:9000/salas/${codigo}/caida.json?ns=demo-zas-default-rtdb`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: String(Date.now() - ms),
  });
  expect(respuesta.ok).toBe(true);
}

test('quien dirige sale y vuelve: cuenta regresiva, llegada nueva y «Seguir sin esperar»', async ({ persona }) => {
  const [ana, beto, caro] = [await persona(quieto), await persona(quieto), await persona(quieto)];
  const red = await conCorte(ana);
  const redDeBeto = await conCorte(beto);
  const codigo = await crearSala(ana);
  await expect(ana.getByText('puedes retomarla en menos de 1 hora', { exact: false })).toBeVisible();
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(beto.getByRole('timer')).toBeVisible();

  red.cortar();
  await expect(beto.getByText(/Ana salió un momento\. La sala espera: \d+:\d\d/)).toBeVisible();
  await expect(beto.getByRole('status').filter({ hasText: 'quedan 10 minutos' })).toBeAttached();
  await expect(boton(beto, 'Salir')).toBeVisible();
  // El reloj del turno se queda quieto mientras no hay quien dirija.
  const reloj = await beto.getByRole('timer').innerText();
  await beto.waitForTimeout(2_500);
  await expect(beto.getByRole('timer')).toHaveText(reloj);

  await entrarPorEnlace(caro, codigo, 'Caro');
  await expect(caro.getByRole('alert')).toContainText('Quien creó la sala salió un momento. Entrarás en cuanto vuelva.');
  await expect(boton(caro, 'Cancelar')).toBeVisible();

  // Beto no está cuando Ana vuelve.
  redDeBeto.cortar();
  await red.volver();
  await expect(ana.getByRole('alert')).toContainText('Esperando a que vuelva Beto', { timeout: 40_000 });
  await boton(ana, 'Seguir sin esperar').click();
  await expect(ana.getByText('Esperando a que vuelva', { exact: false })).toHaveCount(0);
  await expect(ana.locator('body')).not.toBeFocused();
});

test('si llegan todos con el foco en el aviso, el foco pasa al título', async ({ persona }) => {
  const [ana, beto] = [await persona(quieto), await persona(quieto)];
  const red = await conCorte(ana);
  const redDeBeto = await conCorte(beto);
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(beto.getByRole('timer')).toBeVisible();
  redDeBeto.cortar();
  red.cortar();
  await ana.waitForTimeout(1_000);
  await red.volver();
  await boton(ana, 'Seguir sin esperar').focus();
  await redDeBeto.volver();
  await expect(ana.getByText('Esperando a que vuelva', { exact: false })).toHaveCount(0);
  await expect(ana.getByRole('heading', { level: 1 })).toBeFocused();
});

test('pasados los 10 minutos se deja de esperar y se puede volver a intentar', async ({ persona }) => {
  const [ana, beto] = [await persona(quieto), await persona(quieto)];
  const red = await conCorte(ana);
  const abiertas = conexiones(beto);
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  red.cortar();
  await expect(beto.getByText('Ana salió un momento.', { exact: false })).toBeVisible();

  await fueraDesdeHace(codigo, 9 * 60_000 + 40_000);
  await expect(beto.getByText('La sala espera: 0:')).toBeVisible();
  await expect(beto.getByRole('status').filter({ hasText: 'queda menos de un minuto' })).toBeAttached();

  await expect(beto.getByRole('alert')).toContainText(/Ana aún no vuelve\. La sala quedó guardada hasta las \d/, { timeout: 40_000 });
  await expect(beto.getByRole('button')).toHaveText(['Volver a la sala', 'Ir al lobby']);
  // Mientras se ve el aviso no se ocupa conexión.
  await expect.poll(() => abiertas.size).toBe(0);

  await red.volver();
  // La marca de la hora la puso la prueba: se quita como la quita quien dirige al volver.
  await expect(ana.getByText('Sin conexión con el servicio', { exact: false })).toHaveCount(0, { timeout: 40_000 });
  await boton(beto, 'Volver a la sala').click();
  await enSala(beto);
});

test('¡Zas!: con una sola persona se espera, y quien dirige puede terminar la partida', async ({ persona }) => {
  const [ana, beto] = [await persona(quieto), await persona(quieto)];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(ana.getByRole('timer')).toBeVisible();
  await beto.close();
  await expect(ana.getByText(/Falta gente\. La esperamos: \d+:\d\d/)).toBeVisible();
  await boton(ana, 'Terminar partida').click();
  await boton(ana, 'Sí').click();
  await expect(ana.getByRole('alert')).toContainText('La partida se detuvo porque faltaban jugadores.');
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();
});

test('tras dejar de esperar se vuelve al lobby y se entra a otra sala', async ({ persona }) => {
  const [beto, caro] = [await persona(quieto), await persona(quieto)];
  const abiertas = conexiones(beto);
  const hace = (ms: number) => Date.now() - ms;
  const respuesta = await fetch('http://127.0.0.1:9000/salas/ABCDEF.json?ns=demo-zas-default-rtdb', {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify({ anfitrion: 'nadie', creada: hace(3_600_000), caida: hace(590_000) }),
  });
  expect(respuesta.ok).toBe(true);
  await entrarPorEnlace(beto, 'ABCDEF', 'Beto');
  await expect(beto.getByRole('alert')).toContainText('Quien creó la sala aún no vuelve', { timeout: 40_000 });
  await expect.poll(() => abiertas.size).toBe(0);

  const codigo = await crearSala(caro, { titulo: 'Otra sala', apodo: 'Caro' });
  await boton(beto, 'Ir al lobby').click();
  await beto.getByRole('button', { name: /^Otra sala/ }).click();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await enSala(beto);
  await expect(caro.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();
  expect(codigo).not.toBe('ABCDEF');
});

test('recargar ya no termina la sala: quien dirige la retoma sola y nadie pierde su asiento', async ({ persona }) => {
  const real = { ...quieto, sinInterceptar: true };
  const [ana, beto] = [await persona(real), await persona(real)];
  const dialogos: string[] = [];
  ana.on('dialog', (d) => {
    dialogos.push(d.type());
    void d.dismiss();
  });
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await expect(ana).toHaveURL(new RegExp(`#sala=${codigo}$`));
  await ana.locator('body').click();
  await ana.reload();
  await expect(boton(ana, 'Cerrar sala')).toBeVisible();
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();
  await expect(beto.getByText('desconectado')).toHaveCount(0);
  await enSala(beto);
  await expect(beto.getByText('salió un momento', { exact: false })).toHaveCount(0);
  expect(dialogos).toEqual([]);
});
