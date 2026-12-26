// Huecos declarados y uso como persona real.
import type { Page } from '@playwright/test';
import { boton, campo, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, irAlLobby, quieto, test } from './apoyo';

const sinDesborde = (p: Page) =>
  p.evaluate(() => [...document.querySelectorAll('html, main')].every((e) => e.scrollWidth <= e.clientWidth));

async function mesa(persona: (o?: object) => Promise<Page>, apodos: string[], titulo = 'Los viernes') {
  const anfitrion = await persona(quieto);
  const codigo = await crearSala(anfitrion, { apodo: apodos[0], titulo });
  const paginas = [anfitrion];
  for (const apodo of apodos.slice(1)) {
    const p = await persona(quieto);
    await entrarPorEnlace(p, codigo, apodo);
    await enSala(p);
    paginas.push(p);
  }
  return { codigo, paginas };
}

test('CA5 y 8 jugadores: sala llena, fila del lobby deshabilitada y partida que se ve en todos', async ({ persona }) => {
  test.setTimeout(300_000);
  const apodos = ['Ñandú Álvarez', '🎲🎲🎲', 'Maximiliano Ruiz', 'WWWWWWWWWWWWWWWW', 'Beto', 'Caro', 'Dani', 'Eli'];
  const { codigo, paginas } = await mesa(persona, apodos, 'Título larguísimo de ocho 🎉🎉🎉');
  const ana = paginas[0]!;
  await expect(ana.getByRole('heading', { name: 'Jugadores (8/8)' })).toBeVisible();

  const noveno = await persona(quieto);
  await irAlLobby(noveno);
  await expect(noveno.getByRole('button', { name: /Título larguísimo.*8\/8/ })).toBeDisabled();
  await entrarPorEnlace(noveno, codigo, 'Nueve');
  await expect(noveno.getByRole('alert')).toContainText('La sala está llena');

  for (const ancho of [1280, 360]) {
    await ana.setViewportSize({ width: ancho, height: 800 });
    expect(await sinDesborde(ana), `espera a ${ancho}`).toBe(true);
  }
  await ana.setViewportSize({ width: 1280, height: 800 });
  await boton(ana, 'Empezar partida').click();
  const categoria = await ana.getByRole('heading', { level: 1 }).innerText();
  for (const p of paginas) await expect(p.getByRole('heading', { level: 1 })).toHaveText(categoria);

  // Una vuelta entera con el teclado abierto: el orden es al azar y así le toca también al apodo más ancho.
  const conTeclado = paginas[1]!;
  await conTeclado.setViewportSize({ width: 360, height: 300 });
  for (const palabra of ['Árbol', 'burro', 'Casa', 'dado', 'elefante', 'foca', 'gato', 'hilo']) {
    const turno = await deQuienEsElTurno(paginas);
    expect(await sinDesborde(conTeclado), `con teclado, antes de «${palabra}»`).toBe(true);
    await escribir(turno, palabra);
    await expect(campo(turno)).toHaveValue('');
  }
  for (const [ancho, alto] of [[360, 640], [360, 300], [844, 390], [768, 1024], [1280, 800]] as const) {
    await paginas[1]!.setViewportSize({ width: ancho, height: alto });
    expect(await sinDesborde(paginas[1]!), `partida a ${ancho}x${alto}`).toBe(true);
    for (const que of [campo(paginas[1]!), boton(paginas[1]!, 'Enviar'), paginas[1]!.getByRole('timer')]) {
      const caja = (await que.boundingBox())!;
      console.log(`${ancho}x${alto} caja`, Math.round(caja.x), Math.round(caja.y), Math.round(caja.y + caja.height));
    }
  }
});

test('CA21: si el único rival se va, la partida vuelve a la sala de espera a los 15 s', async ({ persona }) => {
  const { paginas } = await mesa(persona, ['Ana', 'Beto']);
  const [ana, beto] = paginas as [Page, Page];
  await boton(ana, 'Empezar partida').click();
  await deQuienEsElTurno(paginas);
  const desde = Date.now();
  await beto.close();
  await expect(ana.getByText('Falta gente', { exact: false })).toBeVisible();
  await expect(ana.getByText('La partida se detuvo porque faltaban jugadores.')).toBeVisible({ timeout: 30_000 });
  console.log('vuelta a la espera tras ms', Date.now() - desde);
  await expect(boton(ana, 'Empezar partida')).toBeDisabled();
});

for (const pestanas of [3, 4]) {
  test(`${pestanas} pestañas del mismo navegador recargan a la vez y ninguna queda fuera por «vetado»`, async ({ persona }) => {
    test.setTimeout(200_000);
    const ana = await persona(quieto);
    const codigo = await crearSala(ana);
    const primera = await persona(quieto);
    const paginas = [primera];
    while (paginas.length < pestanas) paginas.push(await primera.context().newPage());
    for (const [i, p] of paginas.entries()) {
      await p.goto(`zas/#sala=${codigo}`);
      if (i > 0) await boton(p, 'Entrar como otra persona').click();
      await p.getByLabel('Tu apodo').fill(`P${i}`);
      await boton(p, 'Entrar').click();
      await enSala(p);
      await p.waitForTimeout(2_300);
    }
    await Promise.all(paginas.map((p) => p.reload()));
    await primera.waitForTimeout(15_000);
    const fuera: string[] = [];
    for (const [i, p] of paginas.entries()) {
      if (!(await p.getByRole('heading', { name: /^Jugadores/ }).isVisible())) {
        fuera.push(`P${i}: ${(await p.locator('main').innerText()).replace(/\n/g, ' | ')}`);
      }
    }
    expect(fuera).toEqual([]);
  });
}

test('doble clic en crear, entrar, empezar y votar no duplica nada', async ({ persona }) => {
  const ana = await persona(quieto);
  await irAlLobby(ana);
  await boton(ana, 'Crear sala').dblclick();
  await ana.getByLabel('Título de la sala').fill('Doble');
  await ana.getByLabel('Tu apodo').fill('Ana');
  await boton(ana, 'Crear sala').dblclick();
  await enSala(ana);
  const codigo = (await ana.locator('strong').first().innerText()).trim();
  const beto = await persona(quieto);
  await beto.goto(`zas/#sala=${codigo}`);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').dblclick();
  await enSala(beto);
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();
  await boton(ana, 'Empezar partida').dblclick();
  const turno = await deQuienEsElTurno([ana, beto]);
  const otro = turno === ana ? beto : ana;
  await escribir(turno, 'Mango');
  await otro.getByRole('button', { name: /Impugnar «Mango»/ }).click();
  await boton(otro, 'Vale').dblclick();
  await expect(otro.getByText('«Mango» vale', { exact: false }).first()).toBeVisible();
});

for (const quien of ['anfitrión', 'invitado'] as const) {
  test(`doble clic en Enviar (${quien}) no muestra un error tras jugar`, async ({ persona }) => {
    const { paginas } = await mesa(persona, ['Ana', 'Beto']);
    const mio = paginas[quien === 'anfitrión' ? 0 : 1]!;
    await boton(paginas[0]!, 'Empezar partida').click();
    await expect(mio.getByText('¡Tu turno!')).toBeVisible({ timeout: 40_000 });
    await campo(mio).fill('Mango');
    await boton(mio, 'Enviar').dblclick();
    await expect(mio.getByRole('listitem').filter({ hasText: /^M usada$/ })).toBeVisible();
    await mio.waitForTimeout(800);
    await expect(mio.getByText('Todavía no es tu turno.')).toHaveCount(0, { timeout: 500 });
  });
}

test('doble clic en Impugnar (anfitrión) no emite un voto sin querer', async ({ persona }) => {
  // Solo ocurre con quien creó la sala: su pantalla cambia en el acto y el segundo clic cae en el voto.
  const { paginas } = await mesa(persona, ['Ana', 'Beto', 'Caro']);
  const ana = paginas[0]!;
  await boton(ana, 'Empezar partida').click();
  let turno = await deQuienEsElTurno(paginas);
  if (turno === ana) {
    await escribir(ana, 'Pera');
    turno = await deQuienEsElTurno(paginas.slice(1));
  }
  await escribir(turno, 'Mango');
  await ana.getByRole('button', { name: /Impugnar «Mango»/ }).dblclick();
  await ana.waitForTimeout(800);
  console.log('tras doble clic en Impugnar:', (await ana.locator('main').innerText()).slice(0, 160).replace(/\n/g, ' | '));
  await expect(boton(ana, 'No vale')).toBeVisible({ timeout: 500 });
});

test('atrás, adelante y dos salas seguidas', async ({ persona }) => {
  test.setTimeout(200_000);
  const [ana, beto] = [await persona(quieto), await persona(quieto)];
  await ana.goto('');
  await ana.getByRole('link', { name: 'Jugar a ¡Zas!' }).click();
  await boton(ana, /Cada quien en su pantalla/).click();
  await boton(ana, 'Crear sala').click();
  await ana.goBack();
  console.log('atrás desde Crear lleva a', ana.url());
  await ana.goForward();

  const primero = await crearSala(ana, { titulo: 'Primera' });
  await beto.goto('');
  await entrarPorEnlace(beto, primero, 'Beto');
  await enSala(beto);
  await beto.goBack();
  console.log('invitado atrás ->', beto.url());
  await expect(ana.getByText('desconectado')).toBeVisible();
  await beto.goForward();
  await beto.waitForTimeout(4_000);
  console.log('invitado adelante ->', beto.url(), (await beto.locator('main').innerText()).slice(0, 150).replace(/\n/g, ' | '));
  await enSala(beto);
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();

  const dialogos: string[] = [];
  ana.on('dialog', (d) => {
    dialogos.push(d.type());
    void d.dismiss();
  });
  await ana.goBack({ timeout: 3_000 }).catch(() => {});
  await ana.waitForTimeout(1_000);
  console.log('anfitrión atrás con sala viva: diálogos', dialogos, ana.url());

  await boton(ana, 'Cerrar sala').click();
  await boton(ana, 'Sí').click();
  const t = Date.now();
  await boton(ana, 'Crear sala').click();
  await ana.getByLabel('Título de la sala').fill('Segunda');
  await ana.getByLabel('Tu apodo').fill('Ana');
  await boton(ana, 'Crear sala').click();
  await expect(ana.getByRole('heading', { level: 1, name: 'Segunda' })).toBeVisible();
  console.log('segunda sala tardó ms', Date.now() - t);
  const segundo = (await ana.locator('strong').first().innerText()).trim();
  await boton(beto, 'Ir al lobby').click();
  await beto.getByRole('button', { name: /^Segunda/ }).click();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await enSala(beto);
  expect(segundo).not.toBe(primero);
  await expect(beto.getByRole('button', { name: /^Primera/ })).toHaveCount(0);
});

test('textos raros: apodos y títulos largos, con emojis; letras fuera del disco, tildes y Ñ', async ({ persona }) => {
  const ana = await persona(quieto);
  await irAlLobby(ana);
  await boton(ana, 'Crear sala').click();
  await ana.getByLabel('Título de la sala').fill('x'.repeat(31));
  await ana.getByLabel('Tu apodo').fill('Ana');
  await boton(ana, 'Crear sala').click();
  await expect(ana.getByRole('alert')).toContainText('1 a 30');
  await ana.getByLabel('Título de la sala').fill('🎉'.repeat(30));
  await ana.getByLabel('Tu apodo').fill('a'.repeat(17));
  await boton(ana, 'Crear sala').click();
  await expect(ana.getByRole('alert')).toContainText('1 a 16');
  await ana.getByLabel('Tu apodo').fill('👨‍👩‍👧');
  await boton(ana, 'Crear sala').click();
  await enSala(ana);
  console.log('apodo con familia se ve como:', await ana.getByRole('listitem').first().innerText());
  const codigo = (await ana.locator('strong').first().innerText()).trim();
  const beto = await persona({ ...quieto, viewport: { width: 360, height: 640 } });
  await irAlLobby(beto);
  await expect(beto.getByRole('button', { name: /^🎉🎉/ })).toBeVisible();
  expect(await sinDesborde(beto)).toBe(true);
  await entrarPorEnlace(beto, codigo, '<img src=x>');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  const turno = await deQuienEsElTurno([ana, beto]);
  for (const [palabra, motivo] of [['Ñandú', 'no está en el disco'], ['kiwi', 'no está en el disco'], ['123', 'no está en el disco'], ['   ', 'Escribe'], ['a'.repeat(41), '40']] as const) {
    await escribir(turno, palabra);
    await expect(turno.locator('p[role="status"].oculto').last(), palabra).toContainText(motivo);
  }
  await escribir(turno, 'Árbol 🌳');
  await expect(turno.getByRole('listitem').filter({ hasText: /^A usada$/ })).toBeVisible();
});

test('enviar en el último instante: con 1 s en pantalla la palabra entra', async ({ persona }) => {
  const { paginas } = await mesa(persona, ['Ana', 'Beto', 'Caro']);
  await boton(paginas[0]!, 'Empezar partida').click();
  for (const palabra of ['Mango', 'Pera']) {
    const turno = await deQuienEsElTurno(paginas);
    await campo(turno).fill(palabra);
    await turno.waitForFunction(() => document.querySelector('[role="timer"]')!.textContent === '1', null, { polling: 30, timeout: 15_000 });
    await turno.waitForTimeout(700);
    await campo(turno).press('Enter');
    await expect(turno.getByRole('listitem').filter({ hasText: new RegExp(`^${palabra[0]} usada$`) })).toBeVisible({ timeout: 3_000 });
  }
});

test('la calidad 3D baja sola con cuadros lentos y no vuelve a subir', async ({ persona }) => {
  // Beto se queda: a solas, la partida se cierra a los 15 s y con ella la escena.
  const [ana, beto] = [await persona({ disco3d: true }), await persona({ disco3d: false })];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  await expect(ana.locator('[data-escena="3d"]')).toBeVisible();
  const calidad = () => ana.evaluate(() => (document.querySelector('[data-escena] > div:last-child') as any).escena.medidas().calidad as string);
  console.log('calidad antes de frenar', await calidad());
  await ana.evaluate(() => {
    const frenar = () => {
      const fin = performance.now() + 45;
      while (performance.now() < fin);
      if ((window as any).frenando !== false) requestAnimationFrame(frenar);
    };
    requestAnimationFrame(frenar);
  });
  await expect.poll(calidad, { timeout: 30_000 }).toBe('baja');
  await ana.evaluate(() => ((window as any).frenando = false));
  await ana.waitForTimeout(3_000);
  expect(await calidad()).toBe('baja');
});

test('el lobby oculto suelta la conexión al cabo de un minuto y la recupera al volver', async ({ persona }) => {
  test.setTimeout(200_000);
  const p = await persona(quieto);
  const abiertos = new Set<unknown>();
  p.on('websocket', (ws) => {
    if (!ws.url().includes(':9000')) return;
    abiertos.add(ws);
    ws.on('close', () => abiertos.delete(ws));
  });
  await irAlLobby(p);
  await expect(p.getByText('Todavía no hay salas')).toBeVisible();
  expect(abiertos.size).toBe(1);
  const ver = (estado: string) =>
    p.evaluate((e) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => e });
      document.dispatchEvent(new Event('visibilitychange'));
    }, estado);
  await ver('hidden');
  const desde = Date.now();
  await expect.poll(() => abiertos.size, { timeout: 90_000, intervals: [1_000] }).toBe(0);
  console.log('lobby oculto: conexión cerrada a los ms', Date.now() - desde);
  await ver('visible');
  const ana = await persona(quieto);
  await crearSala(ana, { titulo: 'Después' });
  await expect(p.getByText('Después')).toBeVisible();
});
