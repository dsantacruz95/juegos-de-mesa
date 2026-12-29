// Salas de BINGO en el navegador. Cada persona es un contexto aparte: su sesión, su almacenamiento y su pantalla.
import { expect, test as base, type BrowserContext, type Locator, type Page } from '@playwright/test';

import { elegirCuenta, entrarAlSalirLaPuerta, fotoDePrueba, type CuentaDePrueba } from '../navegador/cuentas-apoyo';

const LOCALES = new Set(['127.0.0.1', 'localhost']);
/** Con `CAPTURAS=carpeta` se guardan fotos de las pantallas para revisarlas a ojo. */
const CAPTURAS = process.env.CAPTURAS;

interface Opciones {
  /** Sin esto, un celular de 360 × 640. */
  pantalla?: { width: number; height: number };
  cuenta?: CuentaDePrueba;
  /** Con lo dibujado en 2D: varias pantallas en 3D a la vez agotan un procesador sin tarjeta gráfica. */
  sin3D?: boolean;
}

const quitarWebgl = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto);
  } as typeof original;
};

export const test = base.extend<{ persona: (opciones?: Opciones) => Promise<Page> }>({
  persona: async ({ browser, baseURL }, usar) => {
    const contextos: BrowserContext[] = [];
    const fuera: string[] = [];
    const errores: string[] = [];
    await usar(async ({ pantalla = { width: 360, height: 640 }, cuenta, sin3D } = {}) => {
      const contexto = await browser.newContext({
        baseURL,
        viewport: pantalla,
        hasTouch: pantalla.width < 1000,
        // En GitHub no hay tarjeta gráfica.
        reducedMotion: 'reduce',
      });
      contextos.push(contexto);
      if (cuenta) await elegirCuenta(contexto, cuenta);
      if (sin3D) await contexto.addInitScript(quitarWebgl);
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
      return pagina;
    });
    for (const contexto of contextos) await contexto.close();
    expect(fuera, 'peticiones fuera del equipo').toEqual([]);
    expect(errores, 'errores de la página').toEqual([]);
  },
});

export { expect };

export const foto = async (p: Page, nombre: string) => {
  if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/${nombre}.png` });
};

const TAMANOS = [
  [320, 568],
  [360, 640],
  [390, 844],
  [740, 360],
  [768, 1024],
  [1280, 800],
] as const;

/** Nada se sale por los lados ni queda un texto cortado, en ningún tamaño y también con letras anchas. */
export async function caben(p: Page, nombre: string) {
  const antes = p.viewportSize()!;
  for (const letra of ['', 'Verdana']) {
    await p.evaluate((f) => (document.body.style.fontFamily = f), letra);
    for (const [width, height] of TAMANOS) {
      await p.setViewportSize({ width, height });
      const mal = await p.evaluate(() => {
        const ancho = document.documentElement.clientWidth;
        return [...document.querySelectorAll<HTMLElement>('main button, main h1, main h2, main p, main label')]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            if (!r.width || e.classList.contains('oculto')) return false;
            return r.right > ancho + 1 || r.left < -1 || (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1);
          })
          .map((e) => e.textContent);
      });
      expect(mal, `${nombre} a ${width}×${height} ${letra}`).toEqual([]);
      await foto(p, `${nombre}-${width}x${height}${letra && '-verdana'}`);
    }
  }
  await p.evaluate(() => (document.body.style.fontFamily = ''));
  await p.setViewportSize(antes);
}

/** La pantalla entera, en angosto: para la hoja de capturas. */
export async function fotoEntera(p: Page, nombre: string) {
  if (!CAPTURAS) return;
  const antes = p.viewportSize()!;
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: `${CAPTURAS}/${nombre}.png`, fullPage: true });
  await p.setViewportSize(antes);
}

export const boton = (p: Page | Locator, nombre: string | RegExp) => p.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
export const titulo = (p: Page, nombre: string | RegExp) => p.getByRole('heading', { level: 1, name: nombre });
export const jugadores = (p: Page, n: number) => expect(p.getByRole('heading', { name: `Jugadores (${n}/20)` })).toBeVisible();
export const codigoDe = async (p: Page) =>
  (await p.getByRole('region', { name: 'Invitar' }).locator('strong').innerText()).trim();

/** La capa del ganador. */
export const capa = (p: Page) => p.getByRole('dialog', { name: /^(¡Ganaste!|Gana)/ });

interface Sala {
  nombre?: string;
  /** Sin apodo, solo canta. */
  apodo?: string;
  /** Casillas de «Otra forma», como `fila,columna` desde 1; sin esto, 4 esquinas. */
  forma?: [number, number][];
}

/** Las cuatro primeras de la columna B: con las bolillas en orden, salen pronto. */
export const COLUMNA_B: [number, number][] = [
  [1, 1],
  [2, 1],
  [3, 1],
  [4, 1],
];

export async function llenarSala(p: Page, { nombre = 'Bingo de prueba', apodo, forma }: Sala = {}) {
  await p.goto('bingo/');
  await boton(p, 'Crear sala').click();
  await p.getByLabel('Título de la sala').fill(nombre);
  await p.getByRole('radio', { name: apodo ? 'Sí, dame una cartilla' : 'No, solo canto' }).check();
  if (apodo) await p.getByLabel('Tu apodo').fill(apodo);
  await p.getByRole('radio', { name: forma ? 'Otra forma' : '4 esquinas' }).check();
  for (const [f, c] of forma ?? []) await boton(p, `Fila ${f}, columna ${c}`).click();
}

/** Devuelve el código de la sala. */
export async function crearSala(p: Page, sala: Sala = {}) {
  await llenarSala(p, sala);
  await boton(p, 'Crear sala').click();
  await expect(titulo(p, sala.nombre ?? 'Bingo de prueba')).toBeVisible();
  return codigoDe(p);
}

export async function entrar(p: Page, codigo: string, apodo: string) {
  await p.goto(`bingo/#sala=${codigo}`);
  await p.getByLabel('Tu apodo').fill(apodo);
  await boton(p, 'Entrar').click();
}

export const cartilla = (p: Page) => p.getByRole('table', { name: /^Tu cartilla número/ });
/** La casilla de un número de la B: `n` es la fila, desde 0. */
export const casillaB = (p: Page, fila: number) => cartilla(p).locator('tbody tr').nth(fila).locator('button').first();
export const numeroDe = async (p: Page, fila: number, columna = 0) =>
  Number(await cartilla(p).locator('tbody tr').nth(fila).locator('button').nth(columna).innerText());

/** Desde aquí las bolillas de esta pantalla salen en orden: 1, 2, 3… */
export const enOrden = (p: Page) =>
  p.evaluate(() => {
    const original = crypto.getRandomValues.bind(crypto);
    crypto.getRandomValues = ((arreglo: ArrayBufferView) =>
      arreglo instanceof Uint32Array && arreglo.length === 2 ? arreglo.fill(0) : original(arreglo as Uint8Array<ArrayBuffer>)) as Crypto['getRandomValues'];
  });

/** Saca hasta que hayan salido `hasta`. Entre una y otra la sala pide 2 s: se espera al botón, no al reloj. */
export async function sacarHasta(cantador: Page, desde: number, hasta: number) {
  for (let van = desde + 1; van <= hasta; van++) {
    const sacar = boton(cantador, 'Sacar bolilla');
    await expect(sacar).toHaveAttribute('aria-disabled', 'false');
    await sacar.click();
    await expect(cantador.getByText(new RegExp(`^${van <= 15 ? 'B' : 'I'} ${van}$`))).toBeVisible();
  }
}
