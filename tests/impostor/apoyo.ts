// Lo común de las pruebas de El Impostor: WebGL apagado, ronda sembrada y dedos de verdad.
import { expect, test as base, type CDPSession, type Locator, type Page } from '@playwright/test';
import { AJUSTES, type Ajustes, type Ronda } from '../../src/juegos/impostor/motor/motor';

export { expect };

/** En GitHub no hay tarjeta gráfica: salvo en las pruebas de escena, se juega con el naipe 2D. */
const quitarWebgl = () => {
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
    return tipo.startsWith('webgl') ? null : (original as any).call(this, tipo, ...resto);
  } as typeof original;
};

export const test = base.extend<{ webgl: boolean; sinErrores: void }>({
  webgl: [false, { option: true }],
  context: async ({ context, webgl }, usar) => {
    if (!webgl) await context.addInitScript(quitarWebgl);
    await usar(context);
  },
  sinErrores: [
    async ({ page }, usar) => {
      const errores: string[] = [];
      page.on('pageerror', (e) => errores.push(e.message));
      await usar();
      expect(errores).toEqual([]);
    },
    { auto: true },
  ],
});

export const NOMBRES = ['Ana', 'Beto', 'Carla'];

export const unaRonda = (parte: Partial<Ronda> = {}): Ronda => ({
  nombres: NOMBRES,
  impostores: [1],
  categoria: 'comidas',
  palabra: 'sombrero',
  pista: false,
  empieza: 2,
  fase: 'reparto',
  turno: 0,
  debate: 0,
  fin: null,
  ...parte,
});

export const unosAjustes = (parte: Partial<Ajustes> = {}): Ajustes => ({ ...AJUSTES, nombres: NOMBRES, ...parte });

/** El reloj quieto: nada vence solo, aunque el equipo vaya a tirones. Se avanza con `runFor`. */
export async function pararReloj(page: Page): Promise<void> {
  await page.clock.pauseAt(new Date('2030-01-01T12:00:00'));
}

/** Deja el celular como estaría a media partida y abre el juego. */
export async function sembrar(page: Page, ronda: Ronda | null, ajustes: Ajustes = unosAjustes()): Promise<void> {
  await page.goto('impostor/');
  await page.evaluate(
    ([r, a]) => {
      localStorage.clear();
      sessionStorage.clear();
      localStorage.setItem('impostor-ajustes', JSON.stringify({ v: 1, ...a }));
      if (r) sessionStorage.setItem('impostor-ronda', JSON.stringify({ v: 1, ...r }));
    },
    [ronda, ajustes] as const,
  );
  await page.reload();
  await expect(page.getByRole('button', { name: ronda ? 'Opciones' : /^Repartir/ })).toBeVisible();
}

export const boton = (page: Page, nombre: string | RegExp) => page.getByRole('button', { name: nombre, exact: typeof nombre === 'string' });
export const zona = (page: Page) => page.getByRole('button', { name: /^Carta de / });
export const secreto = (page: Page) => page.locator('[data-secreto]');
/** El nombre de quien tiene el turno (o empieza). */
export const titular = (page: Page) => page.getByRole('heading', { level: 1 });

/** La zona de la carta ya atiende toques (recién pasada los ignora un momento). */
export async function lista(page: Page): Promise<Locator> {
  const carta = zona(page);
  await expect(carta).toBeVisible();
  await expect(carta).not.toHaveAttribute('data-bloqueada');
  return carta;
}

export async function punto(carta: Locator, x = 0.5, y = 0.75): Promise<{ x: number; y: number }> {
  const caja = (await carta.boundingBox())!;
  return { x: caja.x + caja.width * x, y: caja.y + caja.height * y };
}

/** Toques como los del celular, con varios dedos. */
export async function dedos(page: Page) {
  const sesion: CDPSession = await page.context().newCDPSession(page);
  const puestos = new Map<number, { x: number; y: number }>();
  const enviar = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel') =>
    sesion.send('Input.dispatchTouchEvent', { type, touchPoints: [...puestos].map(([id, p]) => ({ id, ...p })) });
  return {
    async tocar(p: { x: number; y: number }, id = 1) {
      puestos.set(id, p);
      await enviar('touchStart');
    },
    async mover(p: { x: number; y: number }, id = 1) {
      puestos.set(id, p);
      await enviar('touchMove');
    },
    async soltar(id = 1) {
      const p = puestos.get(id)!;
      puestos.delete(id);
      // Con otros dedos puestos hay que decir cuál se levanta; la lista vacía los levanta todos.
      await sesion.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: puestos.size ? [{ id, ...p }] : [] });
    },
    async cancelar() {
      puestos.clear();
      await enviar('touchCancel');
    },
  };
}

/** El botón que sigue tras ver la carta: lo toca quien recibe el celular. */
export const recibir = (page: Page) => page.getByRole('button', { name: /^(Soy |Ya está al centro)/ });

/** Sostiene un dedo en la carta hasta verla y la suelta. */
export async function verCarta(page: Page): Promise<string> {
  const carta = await lista(page);
  await carta.hover({ position: { x: 20, y: 20 } });
  await page.mouse.down();
  await page.clock.runFor(200);
  await expect(secreto(page)).toBeVisible();
  const texto = await secreto(page).innerText();
  await page.clock.runFor(600);
  await page.mouse.up();
  await expect(secreto(page)).toHaveCount(0);
  return texto;
}
