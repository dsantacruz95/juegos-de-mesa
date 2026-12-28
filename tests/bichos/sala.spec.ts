// BICHOS con salas de verdad contra los emuladores: `npm run test:bichos`.
// Las reglas del juego se prueban sin navegador; aquí, que las pantallas, la sala y la red se entiendan.
import type { Page } from '@playwright/test';
import { generate } from 'lean-qr';
import {
  boton,
  codigoQr,
  crearSala,
  cuerpos,
  deQuienEsElTurno,
  empezarPartida,
  entrar,
  expect,
  jugadores,
  jugarHastaElFinal,
  jugarTurno,
  mano,
  mirar,
  miTurno,
  sentarse,
  test,
  titulo,
} from './apoyo';

const TARDE = 'Juegas desde la próxima partida.';

test('tablero y tres celulares: partida completa y otra más', async ({ persona }) => {
  test.setTimeout(400_000);
  const nombre = `Sobremesa ${Math.random().toString(36).slice(2, 7)}`;
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero, { nombre });
  await jugadores(tablero, 0);
  await expect(tablero.getByText('Tiempo por turno: Sin límite')).toBeVisible();

  const [ana, beto, caro] = [await persona(), await persona(), await persona()];
  await entrar(ana, codigo, 'Ana');
  // A Beto la sala le sale en la lista.
  await beto.goto('bichos/');
  await beto.getByRole('button', { name: new RegExp(`^${nombre}`) }).click();
  await beto.getByLabel('Tu apodo').fill('Beto');
  await boton(beto, 'Entrar').click();
  await entrar(caro, codigo, 'Caro');
  await jugadores(tablero, 3);
  await boton(tablero, 'Empezar partida').click();

  const celulares = [ana, beto, caro];
  for (const p of celulares) await expect(p.locator('[data-carta]')).toHaveCount(3);
  // Sin límite no hay reloj (CB22).
  await expect(tablero.getByText('sin límite', { exact: true })).toBeVisible();
  await expect(tablero.getByRole('timer')).toHaveCount(0);

  await jugarHastaElFinal(tablero, celulares);
  for (const p of celulares) await expect(titulo(p, /^¡(Gana|Ganaste)/)).toBeVisible();
  // La capa del ganador sale también en el tablero, que no tiene quién la cierre: se va sola.
  const capa = tablero.getByRole('dialog', { name: /^Gana/ });
  await expect(capa).toBeVisible();
  await expect(capa).toHaveCount(0);

  await boton(tablero, 'Jugar otra partida').click();
  for (const p of celulares) await expect(p.locator('[data-carta]')).toHaveCount(3);
  // En los cuerpos: el registro también puede decir «3 cartas».
  await expect(cuerpos(tablero).getByText('3 cartas', { exact: true })).toHaveCount(3);
});

test('recarga a mitad, llegar tarde, mirar y sentarse', async ({ persona }) => {
  const { tablero, codigo, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  for (let i = 0; i < 3; i++) await jugarTurno(await deQuienEsElTurno(celulares));

  const beto = celulares[1]!;
  const antes = await mano(beto);
  await beto.reload();
  await expect(beto.locator('[data-carta]')).toHaveCount(antes.length);
  expect(await mano(beto)).toEqual(antes);

  const dani = await persona();
  await entrar(dani, codigo, 'Dani');
  await expect(dani.getByText(TARDE)).toBeVisible();
  await expect(dani.locator('[data-carta]')).toHaveCount(0);

  const eva = await persona();
  await mirar(eva, codigo);
  await expect(boton(eva, 'Sentarme')).toBeVisible();
  await expect(eva.locator('[data-carta]')).toHaveCount(0);
  await eva.reload();
  await expect(boton(eva, 'Sentarme')).toBeVisible();

  // Con un apodo usado puede volver a mirar y probar con otro.
  await sentarse(eva, 'Ana');
  await expect(titulo(eva, 'Elige otro apodo')).toBeVisible();
  await boton(eva, 'Solo mirar').click();
  await sentarse(eva, 'Eva');
  await expect(eva.getByText(TARDE)).toBeVisible();
  await expect(cuerpos(tablero)).toBeVisible();
});

test('sala llena, solo mirar y expulsión', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  const celulares: Page[] = [];
  for (const apodo of ['Ana', 'Beto', 'Caro', 'Dani', 'Eli', 'Fede']) {
    const p = await persona();
    await entrar(p, codigo, apodo);
    celulares.push(p);
  }
  await jugadores(tablero, 6);

  const gil = await persona();
  await entrar(gil, codigo, 'Gil');
  await expect(gil.getByText('La sala está llena (6 de 6).')).toBeVisible();
  await boton(gil, 'Solo mirar').click();
  await jugadores(gil, 6);
  await expect(boton(gil, 'Sentarme')).toHaveCount(0);

  const caro = celulares[2]!;
  await boton(tablero, 'Expulsar a Caro').click();
  await boton(tablero, 'Sí').click();
  await expect(caro.getByText('Quien creó la sala te sacó de ella.')).toBeVisible();
  await jugadores(tablero, 5);
  // Con un lugar libre, quien miraba ya puede sentarse; la persona expulsada no vuelve.
  await sentarse(gil, 'Gil');
  await jugadores(tablero, 6);
  await caro.reload();
  await caro.getByLabel('Tu apodo').fill('Caro');
  await boton(caro, 'Entrar').click();
  await expect(titulo(caro, 'No estás en la sala')).toBeVisible();
});

test('sala con clave: entrar, mirar y recargar', async ({ persona }) => {
  const [ivo, juli, kai] = [await persona(), await persona(), await persona()];
  const codigo = await crearSala(ivo, { apodo: 'Ivo', clave: 'secreta' });

  await entrar(juli, codigo, 'Juli');
  await juli.getByLabel('Clave de la sala').fill('otra cosa');
  await boton(juli, 'Entrar').click();
  await expect(juli.getByText('Esa clave no es.')).toBeVisible();
  await juli.getByLabel('Clave de la sala').fill('secreta');
  await boton(juli, 'Entrar').click();
  await jugadores(juli, 2);

  await mirar(kai, codigo);
  const darClave = async () => {
    await kai.getByLabel('Clave de la sala').fill('secreta');
    await boton(kai, 'Entrar').click();
    await expect(boton(kai, 'Sentarme')).toBeVisible();
  };
  await darClave();
  // La clave nunca se guarda: al recargar se pide otra vez.
  await kai.reload();
  await darClave();
});

test('miran como mucho cuatro', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  for (let i = 0; i < 4; i++) {
    const p = await persona();
    await mirar(p, codigo);
    await expect(boton(p, 'Sentarme')).toBeVisible();
  }
  const quinto = await persona();
  await mirar(quinto, codigo);
  await expect(quinto.getByText('Ya no hay lugar para mirar esta sala.')).toBeVisible();
});

test('un turno de 30 s que se agota cambia una carta y pasa (CB21)', async ({ persona }) => {
  const { tablero, celulares } = await empezarPartida(persona, ['Ana', 'Beto'], { tiempo: '30 segundos' });
  const actual = await deQuienEsElTurno(celulares);
  const [apodo, otro] = actual === celulares[0] ? ['Ana', celulares[1]!] : ['Beto', celulares[0]!];
  const antes = await mano(actual);
  // Deja una carta a medio elegir.
  const elegida = actual.locator(`[data-carta="${antes[0]}"]`);
  await elegida.click();
  await expect(elegida).toHaveAttribute('aria-pressed', 'true');
  await expect(actual.getByRole('timer')).toBeVisible();

  await expect(miTurno(otro)).toBeVisible({ timeout: 60_000 });
  const despues = await mano(actual);
  expect(despues).toHaveLength(3);
  expect(despues.filter((c) => antes.includes(c))).toHaveLength(2);
  await expect(actual.locator('[data-carta][aria-pressed="true"]')).toHaveCount(0);
  await expect(tablero.getByRole('listitem').filter({ hasText: `Se le acabó el tiempo a ${apodo}` })).toBeVisible();
  await expect(tablero.getByText('Descarte 1', { exact: true })).toBeVisible();
});

test('el QR lleva el enlace exacto de la sala', async ({ persona, baseURL }) => {
  const [tablero, celular] = [await persona('grande'), await persona()];
  const codigo = await crearSala(tablero);
  const enlace = `${baseURL}bichos/#sala=${codigo}`;

  // Sin lector de QR en el Chrome de las pruebas, se compara módulo a módulo con la matriz de ese enlace.
  const comprobar = async (p: Page) => {
    const dibujo = await codigoQr(p).evaluate((svg) => ({
      vista: svg.getAttribute('viewBox'),
      trazo: svg.querySelector('path')!.getAttribute('d')!,
      tinta: svg.querySelector('path')!.getAttribute('fill'),
      papel: svg.querySelector('rect')!.getAttribute('fill'),
    }));
    const qr = generate(enlace);
    const margen = 4;
    const esperados: string[] = [];
    for (let y = 0; y < qr.size; y++) {
      for (let x = 0; x < qr.size; x++) if (qr.get(x, y)) esperados.push(`M${x + margen} ${y + margen}h1v1h-1z`);
    }
    expect(dibujo.vista).toBe(`0 0 ${qr.size + 2 * margen} ${qr.size + 2 * margen}`);
    expect(dibujo.trazo).toBe(esperados.join(''));
    expect([dibujo.tinta, dibujo.papel]).toEqual(['#000', '#fff']);
    const caja = (await codigoQr(p).boundingBox())!;
    expect(caja.width).toBeGreaterThanOrEqual(200);
    expect(caja.height).toBeCloseTo(caja.width, 0);
  };
  await comprobar(tablero);

  await celular.goto(enlace);
  await celular.getByLabel('Tu apodo').fill('Ana');
  await boton(celular, 'Entrar').click();
  await jugadores(celular, 1);
  await expect(codigoQr(celular)).toHaveCount(0);
  await boton(celular, 'Mostrar QR').click();
  await comprobar(celular);
});

test('un código del otro juego lleva a su página, una sola vez', async ({ persona }) => {
  const [deBichos, deZas] = [await persona('grande'), await persona('grande')];
  const bichos = await crearSala(deBichos);
  await deZas.goto('zas/#salas');
  await boton(deZas, 'Crear sala').click();
  await deZas.getByLabel('Título de la sala').fill('Sala de palabras');
  await deZas.getByLabel('Tu apodo').fill('Zoe');
  await boton(deZas, 'Crear sala').click();
  await expect(titulo(deZas, 'Sala de palabras')).toBeVisible();
  const zas = (await deZas.locator('strong').first().innerText()).trim();

  // Código de BICHOS escrito en la otra página: salta y no vuelve a pedir el apodo.
  const lalo = await persona();
  await lalo.goto('zas/#salas');
  await boton(lalo, 'Entrar con código').click();
  await lalo.getByLabel('Código de la sala').fill(bichos);
  await lalo.getByLabel('Tu apodo').fill('Lalo');
  await boton(lalo, 'Entrar').click();
  await expect(lalo).toHaveURL(/\/bichos\/#sala=/);
  await jugadores(lalo, 1);

  const mia = await persona();
  await entrar(mia, zas, 'Mia');
  await expect(mia).toHaveURL(/\/zas\/#sala=/);
  await expect(mia.getByRole('heading', { name: 'Jugadores (2/8)' })).toBeVisible();

  // Quien ya pasó por las demás páginas no rebota: se le avisa.
  for (const [ruta, codigo] of [
    [`bichos/#sala=${zas}&de=zas,bingo`, zas],
    [`zas/#sala=${bichos}&de=bichos,bingo`, bichos],
  ] as const) {
    const p = await persona();
    await p.goto(ruta);
    await p.getByLabel('Tu apodo').fill('Nico');
    await boton(p, 'Entrar').click();
    await expect(p.getByText('Hay una versión nueva del juego.')).toBeVisible();
    expect(p.url()).toContain(codigo);
    expect(p.url()).toContain(ruta.split('#')[0]!);
  }
});

test('lo que recibe un celular no trae la mano de otro', async ({ persona }) => {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero);
  const [ana, beto] = [await persona(), await persona()];

  // Todo mensaje del juego que llega a Ana, sacado de las tramas de Firebase.
  const recibidos: object[] = [];
  const buscar = (valor: unknown) => {
    if (typeof valor === 'string' && valor.startsWith('{')) {
      try {
        buscar(JSON.parse(valor));
      } catch {
        // Trama partida: los mensajes de una partida recién repartida caben en una.
      }
    } else if (valor && typeof valor === 'object') {
      if ('tipo' in valor) recibidos.push(valor);
      else Object.values(valor).forEach(buscar);
    }
  };
  ana.on('websocket', (ws) => ws.on('framereceived', ({ payload }) => buscar(String(payload))));

  await entrar(ana, codigo, 'Ana');
  await entrar(beto, codigo, 'Beto');
  await jugadores(tablero, 2);
  await boton(tablero, 'Empezar partida').click();
  for (const p of [ana, beto]) await expect(p.locator('[data-carta]')).toHaveCount(3);

  // Recién repartido no hay nada a la vista: la única lista de cartas que puede llegar es la mano propia.
  const listas: number[][] = [];
  const juntar = (valor: unknown) => {
    if (Array.isArray(valor) && valor.length && valor.every((x) => typeof x === 'number')) listas.push(valor);
    else if (valor && typeof valor === 'object') Object.values(valor).forEach(juntar);
  };
  recibidos.forEach(juntar);
  const mia = await mano(ana);
  expect(listas.length, 'se leyó la mano que le llegó a Ana').toBeGreaterThan(0);
  for (const lista of listas) expect([...lista].sort((a, b) => a - b)).toEqual(mia);
});

test('el tiempo se elige entre cuatro y todos lo ven antes de empezar (CB2)', async ({ persona }) => {
  const [formulario, tablero, ana] = [await persona(), await persona('grande'), await persona()];
  await formulario.goto('bichos/');
  await boton(formulario, 'Crear sala').click();
  const opciones = formulario.getByRole('group', { name: 'Tiempo por turno' }).getByRole('radio');
  await expect(opciones).toHaveCount(4);
  for (const nombre of ['30 segundos', '60 segundos', '90 segundos', 'Sin límite']) {
    await expect(formulario.getByRole('radio', { name: nombre })).toBeVisible();
  }
  await expect(formulario.getByRole('radio', { name: '60 segundos' })).toBeChecked();

  const codigo = await crearSala(tablero, { tiempo: '90 segundos' });
  await entrar(ana, codigo, 'Ana');
  for (const p of [tablero, ana]) await expect(p.getByText('Tiempo por turno: 90 segundos')).toBeVisible();
});

test('cada lobby dice el juego y el cupo de cada sala, y al tocarla abre el suyo (CB36)', async ({ persona }) => {
  const marca = Math.random().toString(36).slice(2, 7);
  const [deBichos, deZas, lalo] = [await persona('grande'), await persona('grande'), await persona()];
  const bichos = await crearSala(deBichos, { nombre: `Bichos ${marca}` });
  await deZas.goto('zas/#salas');
  await boton(deZas, 'Crear sala').click();
  await deZas.getByLabel('Título de la sala').fill(`Palabras ${marca}`);
  await deZas.getByLabel('Tu apodo').fill('Zoe');
  await boton(deZas, 'Crear sala').click();
  await expect(titulo(deZas, `Palabras ${marca}`)).toBeVisible();
  const zas = (await deZas.locator('strong').first().innerText()).trim();

  const fila = (nombre: string) => lalo.getByRole('button', { name: new RegExp(`^${nombre} ${marca}`) });
  await lalo.goto('zas/#salas');
  await expect(fila('Bichos')).toContainText('BICHOS');
  await expect(fila('Bichos')).toContainText('0/6');
  await expect(fila('Palabras')).toContainText('1/8');
  await fila('Bichos').click();
  await expect(lalo).toHaveURL(new RegExp(`/bichos/#sala=${bichos}`));
  await expect(lalo.getByLabel('Tu apodo')).toBeVisible();

  await lalo.goto('bichos/#salas');
  await expect(fila('Palabras')).toContainText('¡Zas!');
  await expect(fila('Palabras')).toContainText('1/8');
  await fila('Palabras').click();
  await expect(lalo).toHaveURL(new RegExp(`/zas/#sala=${zas}`));
  await expect(lalo.getByLabel('Tu apodo')).toBeVisible();
});

test('si el tablero se cae, un celular sigue dirigiendo sin perder las cartas, y el tablero vuelve a mirar (CR10)', async ({ persona }) => {
  const { tablero, codigo, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  const manos = [await mano(celulares[0]!), await mano(celulares[1]!)];
  const cdp = await tablero.context().newCDPSession(tablero);
  void cdp.send('Page.crash').catch(() => {});

  const [ana, beto] = celulares;
  await expect(ana!.getByText('El tablero salió. Ahora tu pantalla dirige la partida: déjala a la vista.')).toBeVisible({ timeout: 30_000 });
  await expect(beto!.getByText('Ahora dirige Ana.')).toBeVisible({ timeout: 30_000 });
  for (const [i, p] of celulares.entries()) expect(await mano(p)).toEqual(manos[i]);
  await jugarTurno(await deQuienEsElTurno(celulares));

  const vuelta = await tablero.context().newPage();
  // El equipo recuerda que ya miraba: se ofrece volver.
  await vuelta.goto(`bichos/#sala=${codigo}`);
  await boton(vuelta, 'Volver a mirar').click();
  await expect(cuerpos(vuelta)).toBeVisible();
  await expect(vuelta.locator('[data-carta]')).toHaveCount(0);
});

test('recargar el tablero a media partida no la termina: la retoma y sigue siendo tablero', async ({ persona }) => {
  const { tablero, celulares } = await empezarPartida(persona, ['Ana', 'Beto']);
  const antes = await mano(celulares[0]!);
  await tablero.reload();
  await expect(boton(tablero, 'Sala')).toBeVisible();
  await expect(cuerpos(tablero)).toBeVisible();
  await expect(tablero.locator('[data-carta]')).toHaveCount(0);
  expect(await mano(celulares[0]!)).toEqual(antes);
  await jugarTurno(await deQuienEsElTurno(celulares));
});
