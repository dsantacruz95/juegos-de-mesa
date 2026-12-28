// BINGO con salas de verdad contra los emuladores: `npm run test:bingo`.
// Las reglas del juego se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan.
import type { Page } from '@playwright/test';
import { generate } from 'lean-qr';
import {
  boton,
  caben,
  capa,
  cartilla,
  casillaB,
  codigoDe,
  COLUMNA_B,
  crearSala,
  enOrden,
  entrar,
  expect,
  foto,
  fotoEntera,
  jugadores,
  llenarSala,
  numeroDe,
  sacarHasta,
  test,
  titulo,
} from './sala-apoyo';

const PC = { width: 1280, height: 800 };

test('crear, entrar, cambiar cartilla, marcar, BINGO rechazado y aceptado, y otra partida', async ({ persona, baseURL }) => {
  const nombre = `Bingo ${Math.random().toString(36).slice(2, 7)}`;
  const cantador = await persona({ pantalla: PC });
  await llenarSala(cantador, { nombre, forma: COLUMNA_B });
  await caben(cantador, 'crear');
  await fotoEntera(cantador, 'crear');
  await boton(cantador, 'Crear sala').click();
  await expect(titulo(cantador, nombre)).toBeVisible();
  const codigo = await codigoDe(cantador);
  const enlace = `${baseURL}bingo/#sala=${codigo}`;

  // El QR, módulo a módulo contra el enlace exacto.
  await boton(cantador, 'Mostrar QR').click();
  const qr = generate(enlace);
  const esperados: string[] = [];
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) esperados.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  }
  const dibujo = cantador.getByRole('img', { name: `Código QR para entrar a la sala ${codigo}` });
  await expect(dibujo.locator('path')).toHaveAttribute('d', esperados.join(''));

  // Ana por el enlace; Beto desde la lista; Caro solo mira.
  const [ana, beto, caro] = [await persona(), await persona(), await persona()];
  await entrar(ana, codigo, 'Ana');
  await beto.goto('bingo/');
  await expect(beto.getByRole('button', { name: new RegExp(`^${nombre}`) })).toContainText('BINGO');
  await caben(beto, 'lobby');
  await foto(beto, 'lobby');
  await boton(beto, 'Entrar con código').click();
  await beto.getByLabel('Código de la sala').fill(codigo);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await caro.goto(`bingo/#sala=${codigo}`);
  await boton(caro, 'Solo mirar').click();
  await jugadores(cantador, 2);
  await jugadores(caro, 2);
  await expect(cartilla(caro)).toHaveCount(0);
  await caben(cantador, 'espera-cantador');
  await caben(ana, 'espera-jugador');
  await fotoEntera(cantador, 'espera-qr');

  // La cartilla se cambia antes de empezar.
  const numeroDeCartilla = () => ana.getByRole('heading', { name: /^Tu cartilla N\.º/ }).innerText();
  const antes = await numeroDeCartilla();
  await boton(ana, 'Cambiar cartilla').click();
  await expect.poll(numeroDeCartilla).not.toBe(antes);
  await expect(boton(beto, 'Cambiar cartilla')).toBeVisible();

  await boton(cantador, 'Empezar partida').click();
  for (const p of [ana, beto]) await expect(cartilla(p)).toBeVisible();
  await expect(boton(ana, 'Cambiar cartilla')).toHaveCount(0);
  await expect(boton(beto, 'Cambiar cartilla')).toHaveCount(0);
  await expect(cartilla(caro)).toHaveCount(0);
  await enOrden(cantador);

  // Los cuatro de Ana en la columna B: al llegar al mayor ya salieron todos.
  const mios = await Promise.all([0, 1, 2, 3].map((f) => numeroDe(ana, f)));
  const tope = Math.max(...mios);
  await sacarHasta(cantador, 0, 2);
  await expect(ana.getByText('B 2', { exact: true })).toBeVisible();
  // Solo la del momento: la anterior no está en ninguna parte de su pantalla.
  await expect(ana.getByText('B 1', { exact: true })).toHaveCount(0);

  // Un número que no ha salido congela.
  const sinSalir = await numeroDe(ana, 0, 4);
  await cartilla(ana).locator('tbody tr').first().locator('button').nth(4).click();
  await expect(ana.getByText(`El ${sinSalir} no ha salido. Espera 3 s`, { exact: true })).toBeVisible();
  // El castigo se acaba solo.
  await expect(cartilla(ana).locator('[data-fallo]')).toHaveCount(0);
  // La recarga vuelve al mismo asiento y a la misma cartilla.
  const suya = await cartilla(ana).innerText();

  await sacarHasta(cantador, 2, tope);
  await foto(cantador, 'cantador');
  const gritar = boton(ana, /BINGO/);
  await expect(gritar).toHaveAttribute('aria-disabled', 'true');
  for (let f = 0; f < 4; f++) {
    await casillaB(ana, f).click();
    await expect(casillaB(ana, f)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(gritar).toHaveAttribute('aria-disabled', 'false');
  await ana.reload();
  await expect(casillaB(ana, 3)).toHaveAttribute('aria-pressed', 'true');
  expect(await cartilla(ana).innerText()).toBe(suya);
  await expect(cartilla(ana).locator('[data-fallo]')).toHaveCount(0);
  await foto(ana, 'jugador');

  await gritar.click();
  await expect(cantador.getByRole('heading', { name: '¡BINGO!' })).toBeVisible();
  for (const p of [beto, caro]) await expect(p.getByText('Ana cantó BINGO. El cantador lo está revisando.', { exact: true })).toBeVisible();
  await foto(cantador, 'cola');
  await boton(cantador, 'Rechazar').click();
  await boton(cantador, 'Sí, rechazar').click();
  await expect(boton(ana, 'Espera otra bolilla')).toBeVisible();

  await sacarHasta(cantador, tope, tope + 1);
  await boton(ana, '★ ¡BINGO! ★').click();
  await boton(cantador, 'Aceptar: gana Ana').click();

  for (const p of [cantador, ana, beto, caro]) await expect(capa(p)).toContainText('Ana');
  await expect(capa(ana)).toContainText('¡Ganaste!');
  await foto(beto, 'ganador');
  await boton(capa(beto), 'Cerrar').click();
  await expect(titulo(beto, '¡Ana gana!')).toBeVisible();
  // Se quita sola.
  await expect(capa(caro)).toHaveCount(0);
  await expect(titulo(ana, '¡Ganaste!')).toBeVisible();
  // Quien recarga en el final no la vuelve a ver.
  await beto.reload();
  await expect(titulo(beto, '¡Ana gana!')).toBeVisible();
  await expect(capa(beto)).toHaveCount(0);

  await expect(boton(beto, 'Cambiar cartilla')).toBeVisible();
  await boton(cantador, 'Otra partida').click();
  for (const p of [ana, beto]) await expect(cartilla(p)).toBeVisible();
});

/** Una partida con quien canta jugando, dos celulares más y dos bolillas fuera. */
async function empezada(cantador: Page, ana: Page, beto: Page) {
  const codigo = await crearSala(cantador, { apodo: 'Ivo' });
  await entrar(ana, codigo, 'Ana');
  await entrar(beto, codigo, 'Beto');
  await jugadores(cantador, 3);
  await boton(cantador, 'Empezar partida').click();
  for (const p of [cantador, ana, beto]) await expect(cartilla(p)).toBeVisible();
  await enOrden(cantador);
  await sacarHasta(cantador, 0, 2);
  await expect(ana.getByText('B 2', { exact: true })).toBeVisible();
  return codigo;
}

test('quien canta se va: se pregunta y quien acepta conserva su cartilla y ve lo que salió', async ({ persona }) => {
  const [ivo, ana, beto] = [await persona(), await persona(), await persona()];
  await empezada(ivo, ana, beto);
  const suya = await cartilla(ana).innerText();
  await expect(boton(ana, /^Salidas/)).toHaveCount(0);

  await ivo.close();
  await expect(ana.getByText('Ivo salió. ¿Quieres cantar tú?')).toBeVisible({ timeout: 60_000 });
  // Nadie lo recibe sin aceptarlo.
  await expect(boton(ana, /^Salidas/)).toHaveCount(0);
  await caben(ana, 'quieres-cantar');
  await foto(ana, 'quieres-cantar');
  await boton(ana, 'Cantar yo').click();

  await expect(titulo(ana, 'Cantas tú')).toBeVisible();
  expect(await cartilla(ana).innerText()).toBe(suya);
  await boton(ana, 'Salidas: 2').click();
  const salidas = ana.getByRole('dialog').getByRole('region', { name: 'Bolillas que han salido' });
  await expect(salidas.getByText(', salió')).toHaveCount(1);
  await expect(salidas.getByText(', la última')).toHaveCount(1);
  await boton(ana.getByRole('dialog'), 'Cerrar').click();
  await expect(beto.getByText('Ahora dirige Ana.')).toBeVisible();
  await caben(ana, 'canta-y-juega');
  await expect(boton(beto, /^Salidas/)).toHaveCount(0);

  await enOrden(ana);
  await sacarHasta(ana, 2, 3);
  await expect(beto.getByText('B 3', { exact: true })).toBeVisible();
});

test('se va quien canta sin jugar: se le nombra, y a quien llega sin asiento se le pide esperar', async ({ persona }) => {
  const [canta, ana, beto] = [await persona(), await persona(), await persona()];
  const codigo = await crearSala(canta);
  await entrar(ana, codigo, 'Ana');
  await entrar(beto, codigo, 'Beto');
  await jugadores(canta, 2);
  await boton(canta, 'Empezar partida').click();
  await expect(cartilla(ana)).toBeVisible();
  await enOrden(canta);
  await sacarHasta(canta, 0, 2);
  await expect(ana.getByText('B 2', { exact: true })).toBeVisible();

  await canta.close();
  await expect(ana.getByText('Quien canta salió. ¿Quieres cantar tú?')).toBeVisible({ timeout: 60_000 });
  await expect(ana.getByText('El tablero')).toHaveCount(0);

  const nuevo = await persona();
  await entrar(nuevo, codigo, 'Nuevo');
  await boton(nuevo, 'Cantar yo').click();
  await expect(nuevo.getByText('Solo puede seguir quien ya juega en la sala.', { exact: false })).toBeVisible();
  await expect(boton(nuevo, 'Cantar yo')).toHaveCount(0);

  // Quien recarga sí tiene asiento: se le sigue ofreciendo.
  await beto.reload();
  await expect(boton(beto, 'Cantar yo')).toBeVisible();
  await boton(ana, 'Cantar yo').click();
  await expect(titulo(ana, 'Cantas tú')).toBeVisible();
  await expect(ana.getByText('Quien canta salió. Ahora tu pantalla dirige la partida: déjala a la vista.')).toBeVisible();
  // Y quienes esperaban entran sin tocar nada.
  await expect(beto.getByText('B 2', { exact: true })).toBeVisible({ timeout: 60_000 });
  await expect(nuevo.getByText('B 2', { exact: true })).toBeVisible({ timeout: 60_000 });
});

test('retomar la sala desde otro equipo con la misma cuenta', async ({ persona }) => {
  const cuenta = { id: `bingo-${Math.random().toString(36).slice(2, 8)}`, nombre: 'Cantora' };
  const antes = await persona({ cuenta });
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await empezada(antes, ana, beto);
  const suya = await cartilla(antes).innerText();
  await antes.close();
  // Hasta que el servidor nota que se fue, la sala figura abierta: con una máquina lenta tarda.
  await expect
    .poll(async () => (await fetch(`http://127.0.0.1:9000/salas/${codigo}/caida.json?ns=demo-zas-default-rtdb`, { headers: { Authorization: 'Bearer owner' } })).json())
    .not.toBeNull();

  const despues = await persona({ cuenta });
  await despues.goto('bingo/');
  const tarjeta = despues.getByRole('region', { name: 'Tu sala' });
  await expect(tarjeta).toContainText(codigo, { timeout: 60_000 });
  await caben(despues, 'retomar');
  await foto(despues, 'retomar');
  await boton(tarjeta, /^(Retomar|Dirigir desde aquí)$/).click();
  await expect(titulo(despues, 'Cantas tú')).toBeVisible();
  expect(await cartilla(despues).innerText()).toBe(suya);
  await expect(boton(despues, 'Salidas: 2')).toBeVisible();

  await enOrden(despues);
  await sacarHasta(despues, 2, 3);
  await expect(ana.getByText('B 3', { exact: true })).toBeVisible({ timeout: 60_000 });
});
