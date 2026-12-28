// Cada persona es un contexto aparte: su sesión, su almacenamiento y su pantalla.
import { expect, test as base, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from '@playwright/test';

import { elegirCuenta, entrarAlSalirLaPuerta, fotoDePrueba, type CuentaDePrueba } from './cuentas-apoyo';

const LOCALES = new Set(['127.0.0.1', 'localhost']);
const BASE = 'http://127.0.0.1:9000';
const NS = 'demo-zas-default-rtdb';

/**
 * `disco3d` obliga a usar la escena 3D también en GitHub. Con `sinInterceptar`, sus WebSocket son los del navegador:
 * interceptados, lo que envía una página al irse se pierde.
 */
type Persona = (
  opciones?: BrowserContextOptions & {
    disco3d?: boolean;
    sinInterceptar?: boolean;
    cuenta?: CuentaDePrueba;
    /** Deja la puerta a la vista para probarla. */
    sinEntrar?: boolean;
  },
) => Promise<Page>;

/** Sin tarjeta gráfica, varias personas en 3D agotan el procesador y los turnos se pasan antes de jugar. */
const LIGERO = !!process.env.GITHUB_ACTIONS;

const quitarWebgl = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as any).call(this, tipo, ...resto);
  } as typeof original;
};

export const test = base.extend<{ persona: Persona }>({
  persona: async ({ browser, baseURL }, usar) => {
    const respuesta = await fetch(`${BASE}/.json?ns=${NS}`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
    if (!respuesta.ok) throw new Error('Los emuladores no están en marcha: usa `npm run test:navegador`.');

    const contextos: BrowserContext[] = [];
    const fuera: string[] = [];
    const errores: string[] = [];
    await usar(async ({ disco3d = !LIGERO, sinInterceptar, cuenta, sinEntrar, ...opciones } = {}) => {
      const contexto = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, ...opciones });
      contextos.push(contexto);
      if (!disco3d) await contexto.addInitScript(quitarWebgl);
      if (cuenta) await elegirCuenta(contexto, cuenta);
      // Primera barrera, y además deja constancia: nada sale de este equipo.
      await contexto.route(
        (url) => url.protocol.startsWith('http') && !LOCALES.has(url.hostname),
        (ruta) => {
          fuera.push(ruta.request().url());
          return ruta.abort();
        },
      );
      await contexto.route('https://lh3.googleusercontent.com/**', fotoDePrueba);
      // Sin esta, queda la barrera del propio Chrome, que no resuelve nombres de fuera.
      if (!sinInterceptar) {
        await contexto.routeWebSocket(
          (url) => !LOCALES.has(url.hostname),
          (ws) => {
            fuera.push(ws.url());
            void ws.close();
          },
        );
      }
      contexto.on('page', (p) => p.on('pageerror', (e) => errores.push(e.message)));
      const pagina = await contexto.newPage();
      if (!sinEntrar) await entrarAlSalirLaPuerta(pagina);
      return pagina;
    });
    for (const contexto of contextos) await contexto.close();
    expect(fuera, 'peticiones fuera del equipo').toEqual([]);
    expect(errores, 'errores de la página').toEqual([]);
  },
});

export { expect };

/** Sin animaciones: varias personas en el mismo equipo alcanzan a impugnar en sus 5 s. */
export const quieto = { reducedMotion: 'reduce' as const };

export const boton = (p: Page | Locator, nombre: string | RegExp) => p.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });

/** Como cualquiera: abre el juego y elige las salas. */
export async function irAlLobby(p: Page) {
  await p.goto('zas/');
  await boton(p, /Cada quien en su pantalla/).click();
}

export async function crearSala(p: Page, { titulo = 'Los viernes', apodo = 'Ana', clave = '', enLobby = true } = {}) {
  await irAlLobby(p);
  await boton(p, 'Crear sala').click();
  await p.getByLabel('Título de la sala').fill(titulo);
  await p.getByLabel('Tu apodo').fill(apodo);
  if (clave) await p.getByLabel('Clave (opcional)').fill(clave);
  if (!enLobby) await p.getByLabel('Mostrar en el lobby').uncheck();
  await boton(p, 'Crear sala').click();
  await expect(p.getByRole('heading', { level: 1, name: titulo })).toBeVisible();
  return (await p.locator('strong').first().innerText()).trim();
}

export async function entrarPorEnlace(p: Page, codigo: string, apodo: string) {
  await p.goto(`zas/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
}

export const enSala = (p: Page) => expect(p.getByRole('heading', { name: /^Jugadores/ })).toBeVisible();

export const campo = (p: Page) => p.getByLabel('Tu palabra');

export async function escribir(p: Page, palabra: string) {
  await campo(p).fill(palabra);
  await campo(p).press('Enter');
}

/** Espera a que a alguna de las personas le toque. */
export async function deQuienEsElTurno(paginas: Page[]): Promise<Page> {
  let actual: Page | null = null;
  await expect
    .poll(
      async () => {
        for (const p of paginas) {
          if (await p.getByText('¡Tu turno!').isVisible()) actual = p;
        }
        return actual !== null;
      },
      { intervals: [200], timeout: 40_000 },
    )
    .toBe(true);
  return actual!;
}
