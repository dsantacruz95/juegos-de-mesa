// Salas de BICHOS en el navegador. Cada persona es un contexto aparte: su sesión, su almacenamiento y su pantalla.
// Las pruebas corren a la vez contra el mismo emulador: cada una crea su sala y nadie borra la base.
import { expect, test as base, type BrowserContext, type Page } from '@playwright/test';

import { entrarAlSalirLaPuerta, fotoDePrueba } from '../navegador/cuentas-apoyo';

const LOCALES = new Set(['127.0.0.1', 'localhost']);
/** Con `FRENO=4` la CPU va cuatro veces más lenta, para parecerse a una máquina de GitHub. */
const FRENO = Number(process.env.FRENO ?? 0);

/** Un celular de 360 px, o con `grande` la pantalla que hace de tablero. */
type Persona = (grande?: 'grande') => Promise<Page>;

export const test = base.extend<{ persona: Persona }>({
  persona: async ({ browser, baseURL }, usar) => {
    const contextos: BrowserContext[] = [];
    const fuera: string[] = [];
    const errores: string[] = [];
    await usar(async (grande) => {
      const contexto = await browser.newContext({
        baseURL,
        viewport: grande ? { width: 1280, height: 800 } : { width: 360, height: 640 },
        hasTouch: !grande,
        deviceScaleFactor: 1,
        reducedMotion: 'reduce',
      });
      contextos.push(contexto);
      // Primera barrera, y además deja constancia: nada sale de este equipo.
      await contexto.route(
        (url) => url.protocol.startsWith('http') && !LOCALES.has(url.hostname),
        (ruta) => {
          fuera.push(ruta.request().url());
          return ruta.abort();
        },
      );
      await contexto.route('https://lh3.googleusercontent.com/**', fotoDePrueba);
      await contexto.routeWebSocket(
        (url) => !LOCALES.has(url.hostname),
        (ws) => {
          fuera.push(ws.url());
          void ws.close();
        },
      );
      const pagina = await contexto.newPage();
      await entrarAlSalirLaPuerta(pagina);
      pagina.on('pageerror', (e) => errores.push(e.message));
      if (FRENO) await (await contexto.newCDPSession(pagina)).send('Emulation.setCPUThrottlingRate', { rate: FRENO });
      return pagina;
    });
    for (const contexto of contextos) await contexto.close();
    expect(fuera, 'peticiones fuera del equipo').toEqual([]);
    expect(errores, 'errores de la página').toEqual([]);
  },
});

export { expect };

export const boton = (p: Page, nombre: string | RegExp) => p.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
export const titulo = (p: Page, nombre: string | RegExp) => p.getByRole('heading', { level: 1, name: nombre });
export const miTurno = (p: Page) => p.getByRole('heading', { name: '¡Tu turno!' });
export const cuerpos = (p: Page) => p.getByRole('list', { name: 'Cuerpos' });
export const jugadores = (p: Page, n: number) => expect(p.getByRole('heading', { name: `Jugadores (${n}/6)` })).toBeVisible();
export const codigoQr = (p: Page) => p.getByRole('img', { name: /^Código QR/ });

interface Sala {
  nombre?: string;
  tiempo?: '30 segundos' | '90 segundos' | 'Sin límite';
  clave?: string;
  /** Sin apodo, la pantalla es el tablero. */
  apodo?: string;
  /** Sin decirlo, lo que venga marcado. */
  expansion?: boolean;
  sinViti?: boolean;
}

/** Devuelve el código de la sala. */
export async function crearSala(p: Page, { nombre = 'Mesa de prueba', tiempo = 'Sin límite', clave, apodo, expansion, sinViti }: Sala = {}) {
  await p.goto('bichos/');
  await boton(p, 'Crear sala').click();
  await p.getByLabel('Título de la sala').fill(nombre);
  await p.getByRole('radio', { name: apodo ? 'Voy a jugar' : 'Esta pantalla es el tablero' }).check();
  await p.getByRole('radio', { name: tiempo }).check();
  if (apodo) await p.getByLabel('Tu apodo').fill(apodo);
  if (clave) await p.getByLabel('Clave (opcional)').fill(clave);
  if (expansion) await p.getByRole('radio', { name: 'Expansión' }).check();
  if (sinViti) await p.getByRole('checkbox', { name: 'Incluir a Viti' }).uncheck();
  await boton(p, 'Crear sala').click();
  await expect(titulo(p, nombre)).toBeVisible();
  return (await p.locator('strong').first().innerText()).trim();
}

export async function entrar(p: Page, codigo: string, apodo: string) {
  await p.goto(`bichos/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
}

export async function mirar(p: Page, codigo: string) {
  await p.goto(`bichos/#sala=${codigo}`);
  await boton(p, 'Solo mirar').click();
}

export async function sentarse(p: Page, apodo: string) {
  await boton(p, 'Sentarme').click();
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Ocupar un asiento').click();
}

/** Tablero y celulares, ya repartidos. */
export async function empezarPartida(persona: Persona, apodos: string[], sala: Sala = {}) {
  const tablero = await persona('grande');
  const codigo = await crearSala(tablero, sala);
  const celulares: Page[] = [];
  for (const apodo of apodos) {
    const p = await persona();
    await entrar(p, codigo, apodo);
    celulares.push(p);
  }
  await jugadores(tablero, apodos.length);
  await boton(tablero, 'Empezar partida').click();
  for (const p of celulares) await expect(p.locator('[data-carta]')).toHaveCount(3);
  return { tablero, codigo, celulares };
}

/** Las cartas de la mano, de menor a mayor: primero órganos, luego bichos, medicinas y tratamientos. */
export const mano = async (p: Page) =>
  (await p.locator('[data-carta]').evaluateAll((cartas) => cartas.map((c) => Number(c.getAttribute('data-carta'))))).sort(
    (a, b) => a - b,
  );

export async function deQuienEsElTurno(celulares: Page[]) {
  let actual: Page | undefined;
  await expect
    .poll(async () => {
      for (const p of celulares) if (await miTurno(p).isVisible()) actual = p;
      return !!actual;
    })
    .toBe(true);
  return actual!;
}

/**
 * Juega la primera carta que se pueda y, si ninguna, las cambia todas. Se repite hasta que la mano cambie:
 * justo después de una jugada los toques se ignoran medio segundo.
 */
export async function jugarTurno(p: Page) {
  const antes = await mano(p);
  const cambio = (timeout: number) => expect.poll(async () => String(await mano(p)), { timeout }).not.toBe(String(antes));
  const confirmar = p.locator('[data-confirmar]');
  const objetivos = p.locator('section[aria-labelledby="objetivos"] button');

  await expect(async () => {
    if (String(await mano(p)) !== String(antes)) return;
    if (await boton(p, 'Cancelar').isVisible()) await boton(p, 'Cancelar').click();
    for (const carta of antes) {
      await p.locator(`[data-carta="${carta}"]`).click();
      if (await boton(p, 'Descartar esta').isVisible()) {
        await boton(p, 'Cancelar').click();
        continue;
      }
      expect(await confirmar.count(), 'la carta quedó elegida').toBe(1);
      // Un objetivo, o dos en el intercambio; en el estornudo ya viene propuesto.
      if (!(await confirmar.isEnabled())) await objetivos.first().click();
      if (!(await confirmar.isEnabled())) await objetivos.and(p.locator('[aria-pressed="false"]')).first().click();
      await confirmar.click({ timeout: 2_000 });
      return cambio(3_000);
    }
    await boton(p, 'Descartar…').click();
    for (const carta of antes) await p.locator(`[data-carta="${carta}"]`).click();
    await confirmar.click({ timeout: 2_000 });
    await cambio(3_000);
  }).toPass({ timeout: 45_000 });
}

/** Turnos hasta que alguien gane. */
export async function jugarHastaElFinal(tablero: Page, celulares: Page[]) {
  const otra = boton(tablero, 'Jugar otra partida');
  for (let turno = 0; turno < 600; turno++) {
    let actual: Page | undefined;
    await expect
      .poll(
        async () => {
          if (await otra.isVisible()) return true;
          for (const p of celulares) if (await miTurno(p).isVisible()) actual = p;
          return !!actual;
        },
        { intervals: [50, 100, 250] },
      )
      .toBe(true);
    if (!actual) return;
    await jugarTurno(actual);
  }
  throw new Error('En 600 turnos no ganó nadie');
}
