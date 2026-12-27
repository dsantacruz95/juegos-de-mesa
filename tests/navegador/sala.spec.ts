import { boton, crearSala, enSala, entrarPorEnlace, expect, test, irAlLobby } from './apoyo';

test('la portada muestra los tres juegos y el enlace de ¡Zas! lleva al juego', async ({ persona }) => {
  const p = await persona();
  await p.goto('');
  await expect(p.getByRole('listitem')).toHaveCount(3);
  await p.getByRole('link', { name: 'Jugar a ¡Zas!' }).click();
  await boton(p, /Cada quien en su pantalla/).click();
  await expect(p.getByRole('heading', { level: 1, name: '¡Zas!' })).toBeVisible();
  await p.reload();
  await expect(boton(p, 'Crear sala')).toBeVisible();
});

test('las pruebas no pueden alcanzar el proyecto real', async ({ persona }) => {
  const p = await persona();
  await irAlLobby(p);
  // Sin las rutas del contexto, para comprobar la barrera del propio Chrome.
  await p.context().unrouteAll();
  const salio = await p.evaluate(() =>
    fetch('https://juegos-de-mesa-960fd-default-rtdb.firebaseio.com/.json', { mode: 'no-cors' }).then(
      () => true,
      () => false,
    ),
  );
  expect(salio).toBe(false);
});

test('lobby: entrar desde la lista, ocultar, cerrar la entrada y sala no listada', async ({ persona }) => {
  const [ana, beto, caro] = [await persona(), await persona({ timezoneId: 'America/Lima' }), await persona()];
  await irAlLobby(beto);
  await expect(beto.getByText('Todavía no hay salas')).toBeVisible();

  await crearSala(ana, { titulo: 'Los viernes' });
  await crearSala(caro, { titulo: 'Solo amigos', apodo: 'Caro', enLobby: false });
  const fila = beto.getByRole('button', { name: /Los viernes.*1\/8.*Esperando/ });
  await expect(fila).toBeVisible();
  await expect(beto.getByText('Solo amigos')).toHaveCount(0);

  await fila.click();
  await beto.getByLabel('Tu apodo').fill('ana');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByText('Ese apodo ya está en la sala')).toBeVisible();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await enSala(beto);
  await expect(ana.getByText('Beto')).toBeVisible();

  const dani = await persona();
  await irAlLobby(dani);
  await expect(dani.getByRole('button', { name: /Los viernes.*2\/8/ })).toBeVisible();
  await boton(ana, 'Cerrar entrada').click();
  await expect(dani.getByText('Los viernes')).toHaveCount(0);
  await boton(ana, 'Abrir entrada').click();
  await expect(dani.getByText('Los viernes')).toBeVisible();
  await boton(dani, 'Ocultar la sala Los viernes').click();
  await expect(dani.getByText('Los viernes')).toHaveCount(0);
});

test('entrar con código: errores claros y clave solo si la sala la exige', async ({ persona }) => {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana, { clave: 'mango123' });

  await irAlLobby(beto);
  await expect(beto.getByRole('button', { name: /Los viernes.*Con clave/ })).toBeVisible();
  await boton(beto, 'Entrar con código').click();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('alert')).toContainText('6 letras o números');
  await beto.getByLabel('Código de la sala').fill(codigo === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('alert')).toContainText('No encontramos esa sala');
  await boton(beto, 'Volver a intentar').click();

  await beto.getByLabel('Código de la sala').fill(codigo);
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('heading', { name: 'Sala con clave' })).toBeVisible();
  await expect(beto.getByText('No uses una contraseña de otra cuenta.')).toBeVisible();
  await beto.getByLabel('Clave de la sala').fill('nones');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('alert')).toContainText('Esa clave no es');
  // Sin la clave correcta no llega nada de la sala.
  await expect(beto.getByText('Ana')).toHaveCount(0);
  await beto.getByLabel('Clave de la sala').fill('mango123');
  await boton(beto, 'Entrar').click();
  await enSala(beto);

  const guardado = await beto.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]));
  expect(guardado).not.toContain('mango123');
});

test('un jugador solo no puede empezar', async ({ persona }) => {
  const ana = await persona();
  await crearSala(ana);
  await expect(boton(ana, 'Empezar partida')).toBeDisabled();
  await expect(ana.getByText('Faltan jugadores')).toBeVisible();
});

test('expulsar: sale con un mensaje y no puede volver', async ({ persona }) => {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Expulsar a Beto').click();
  await boton(ana, 'Sí').click();
  await expect(beto.getByRole('alert')).toContainText('te sacó');
  await expect(ana.getByText('Beto')).toHaveCount(0);

  // El enlace sigue en la dirección: recargar es volver a intentarlo.
  await beto.reload();
  await beto.getByLabel('Tu apodo').fill('Otro');
  await boton(beto, 'Entrar').click();
  await expect(beto.getByRole('alert')).toContainText('No puedes entrar a esta sala');
});

test('recarga, pestaña cerrada y dos pestañas del mismo navegador', async ({ persona }) => {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);

  await beto.reload();
  await enSala(beto);
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();

  const otra = await beto.context().newPage();
  await otra.goto(`zas/#sala=${codigo}`);
  await boton(otra, 'Entrar como otra persona').click();
  await otra.getByLabel('Tu apodo').fill('Caro');
  await boton(otra, 'Entrar').click();
  await enSala(otra);
  await expect(ana.getByRole('heading', { name: 'Jugadores (3/8)' })).toBeVisible();

  // Cerrar la pestaña libera su asiento en la sala de espera.
  await otra.close();
  await expect(ana.getByText('desconectado')).toBeVisible();
});

test('volver como la misma persona desde otra pestaña', async ({ persona }) => {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  const otra = await beto.context().newPage();
  await otra.goto(`zas/#sala=${codigo}`);
  await boton(otra, 'Volver como Beto').click();
  await enSala(otra);
  await expect(beto.getByRole('alert')).toContainText('otra pestaña');
  await expect(ana.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();
});

test('si quien creó la sala sale, todos lo saben', async ({ persona }) => {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Cerrar sala').click();
  await boton(ana, 'Sí').click();
  await expect(beto.getByRole('alert')).toContainText('La sala terminó');
  await boton(beto, 'Ir al lobby').click();
  await expect(beto.getByText('Todavía no hay salas')).toBeVisible();
});

test('si la pestaña del anfitrión desaparece, la sala queda en pausa y sale del lobby', async ({ persona }) => {
  const [ana, beto, caro] = [await persona({ sinInterceptar: true }), await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await irAlLobby(caro);
  await expect(caro.getByText('Los viernes')).toBeVisible();
  // Como cuando el sistema mata la pestaña: no le da tiempo a despedirse.
  const cdp = await ana.context().newCDPSession(ana);
  void cdp.send('Page.crash').catch(() => {});
  await expect(beto.getByText('Ana salió un momento. La sala espera:')).toBeVisible({ timeout: 40_000 });
  await expect(boton(beto, 'Salir')).toBeVisible();
  await expect(caro.getByText('Los viernes')).toHaveCount(0);
});

test('con el servicio caído se avisa y nada se queda cargando', async ({ persona }) => {
  const p = await persona();
  await p.context().route(/127\.0\.0\.1:(9000|9099)/, (ruta) => ruta.abort());
  await p.context().routeWebSocket(/:9000/, (ws) => void ws.close());
  await irAlLobby(p);
  await expect(p.getByRole('alert')).toContainText('No podemos cargar la lista');
  await expect(boton(p, 'Entrar con código')).toBeEnabled();
  await boton(p, 'Crear sala').click();
  await p.getByLabel('Título de la sala').fill('Nada');
  await p.getByLabel('Tu apodo').fill('Ana');
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('alert')).toContainText('No hay conexión con el servicio', { timeout: 40_000 });
  await expect(boton(p, 'Crear sala')).toBeEnabled();
});

test('el lobby muestra primero las salas de mi ubicación', async ({ persona }) => {
  const peru = await persona({ timezoneId: 'America/Lima' });
  const espana = await persona({ timezoneId: 'Europe/Madrid' });
  await crearSala(peru, { titulo: 'Desde Lima' });
  await crearSala(espana, { titulo: 'Desde Madrid' });

  const yo = await persona({ timezoneId: 'America/Lima' });
  await irAlLobby(yo);
  const filas = yo.locator('section li');
  await expect(filas).toHaveCount(2);
  await expect(filas.first()).toContainText('Desde Lima');
  await yo.getByRole('combobox', { name: 'Mi ubicación' }).selectOption('ES');
  await expect(filas.first()).toContainText('Desde Madrid');
  await yo.getByRole('combobox', { name: 'Mostrar' }).selectOption('mia');
  await expect(filas).toHaveCount(1);
  await yo.reload();
  await expect(yo.getByRole('combobox', { name: 'Mi ubicación' })).toHaveValue('ES');
});
