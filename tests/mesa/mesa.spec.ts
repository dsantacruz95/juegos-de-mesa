import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test as base, type Page } from '@playwright/test';
import { CATEGORIAS } from '../../src/juegos/zas/categorias';
import { LETRAS } from '../../src/juegos/zas/motor/letras';

const LARGA = [...CATEGORIAS].sort((a, b) => b.length - a.length)[0]!;
const CAPTURAS = resolve(import.meta.dirname, '../../.ia/runs/20261226-web-de-juegos-de-mesa-con-salas-zas/capturas');

// Toda prueba comprueba que no sale nada del equipo y que la página no falla.
// Entrega la lista de peticiones que salieron del equipo (todas cortadas).
const test = base.extend<{ vigia: string[] }>({
  vigia: [
    async ({ context }, usar) => {
      const fuera: string[] = [];
      const errores: string[] = [];
      await context.route(
        (url) => url.protocol.startsWith('http') && url.host !== '127.0.0.1:5181',
        (ruta) => {
          fuera.push(ruta.request().url());
          return ruta.abort();
        },
      );
      await context.routeWebSocket(
        () => true,
        (ws) => {
          fuera.push(ws.url());
          void ws.close();
        },
      );
      context.on('page', (p) => p.on('pageerror', (e) => errores.push(e.message)));
      // Cuenta los sonidos que se programan y los contextos de audio creados.
      await context.addInitScript(() => {
        const marcas = { contextos: 0, sonidos: 0 };
        Object.assign(window, { marcas });
        const Original = window.AudioContext;
        window.AudioContext = class extends Original {
          constructor() {
            super();
            marcas.contextos++;
          }
        };
        const arrancar = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (cuando) {
          marcas.sonidos++;
          arrancar.call(this, cuando);
        };
      });
      await usar(fuera);
      expect(fuera, 'peticiones fuera del equipo').toEqual([]);
      expect(errores, 'errores de la página').toEqual([]);
    },
    { auto: true },
  ],
});

const marcas = (p: Page) => p.evaluate(() => (window as unknown as { marcas: { contextos: number; sonidos: number } }).marcas);
const boton = (p: Page, nombre: string) => p.getByRole('button', { name: nombre, exact: true });
const letra = (p: Page, l: string) => p.getByRole('group', { name: 'Ruleta de letras' }).getByRole('button', { name: l, exact: true });
const usada = (p: Page, l: string) => letra(p, `${l}, usada`);
const fase = (p: Page, f: string) => expect(p.locator(`main[data-fase="${f}"]`)).toBeVisible();
const contador = (p: Page) => p.getByRole('timer');
const correr = (p: Page, ms: number) => p.clock.runFor(ms);
const foto = (p: Page, nombre: string) => p.screenshot({ path: `${CAPTURAS}/mesa-${nombre}.png`, animations: 'disabled' });

/** Cada línea de la pregunta de salir queda centrada, quepa en una o se parta en dos. */
async function preguntaCentrada(p: Page) {
  const desvios = await p.getByRole('group', { name: '¿Salir de la partida?' }).evaluate((fila) => {
    const lineas = new Map<number, DOMRect[]>();
    for (const e of fila.children) {
      const caja = e.getBoundingClientRect();
      const centro = Math.round((caja.top + caja.bottom) / 2);
      lineas.set(centro, [...(lineas.get(centro) ?? []), caja]);
    }
    return [...lineas.values()].map((cajas) => {
      const izquierda = Math.min(...cajas.map((c) => c.left));
      const derecha = Math.max(...cajas.map((c) => c.right));
      return Math.abs((izquierda + derecha) / 2 - innerWidth / 2);
    });
  });
  expect(Math.max(...desvios), 'desvío del centro, en px').toBeLessThan(2);
}

/** Abre el modo mesa con el reloj en manos de la prueba. */
async function abrir(p: Page, jugadores: number) {
  await p.clock.install({ time: 0 });
  await p.goto('zas/#mesa');
  await boton(p, String(jugadores)).click();
  await p.clock.pauseAt(60_000);
}

async function empezar(p: Page, jugadores = 2) {
  await abrir(p, jugadores);
  await boton(p, 'Empezar').click();
  await correr(p, 5_400);
  await fase(p, 'turno');
}

/** Toca una letra pasado el bloqueo del cambio de turno. */
async function decir(p: Page, l: string) {
  await correr(p, 300);
  await letra(p, l).tap();
  await expect(usada(p, l)).toBeVisible();
}

/** Deja correr el reloj hasta el "¡ZAS!". */
async function agotar(p: Page) {
  // A pasos: quizá ya se gastó parte del turno, y el "¡ZAS!" solo dura 2,5 s.
  for (let ms = 0; ms < 10_500 && !(await p.locator('main[data-fase="eliminado"]').count()); ms += 500) await correr(p, 500);
  await fase(p, 'eliminado');
}

async function sinFallos(p: Page, pantalla: string) {
  // El análisis necesita que corran sus temporizadores.
  await p.clock.resume();
  // Que terminen los fundidos de entrada.
  await p.waitForTimeout(700);
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  const graves = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(graves.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), pantalla).toEqual([]);
  await p.clock.pauseAt((await p.evaluate(() => Date.now())) + 100);
}

/** Las 20 letras: de 44 px o más, enteras en pantalla, sin encimarse y sin nada encima. */
async function letrasTocables(p: Page) {
  const cajas = await p.locator('[aria-label="Ruleta de letras"] button').evaluateAll((botones) =>
    botones.map((b) => {
      const r = b.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      // El ancho de maquetación: la caja de un elemento girado es mayor que el botón.
      return { x, y, d: (b as HTMLElement).offsetWidth, libre: document.elementFromPoint(x, y) === b };
    }),
  );
  const { width, height } = p.viewportSize()!;
  expect(cajas).toHaveLength(20);
  for (const [i, a] of cajas.entries()) {
    expect(a.d, 'tamaño').toBeGreaterThanOrEqual(44);
    expect(a.libre, 'sin nada encima').toBe(true);
    expect(a.x - a.d / 2).toBeGreaterThanOrEqual(0);
    expect(a.y - a.d / 2).toBeGreaterThanOrEqual(0);
    expect(a.x + a.d / 2).toBeLessThanOrEqual(width);
    expect(a.y + a.d / 2).toBeLessThanOrEqual(height);
    for (const b of cajas.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual((a.d + b.d) / 2);
  }
}

/** Los botones sueltos de la partida quedan enteros en pantalla y sin tapar letras. */
async function controlesEnPantalla(p: Page) {
  const fallos = await p.locator('main button:not([inert] *)').evaluateAll((botones) =>
    botones
      .filter((b) => !b.closest('[aria-label="Ruleta de letras"]'))
      .filter((b) => {
        const r = b.getBoundingClientRect();
        return !(r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.height >= 44 &&
          b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
      })
      .map((b) => b.textContent),
  );
  expect(fallos).toEqual([]);
}

/**
 * Con cada categoría: ningún texto ajustado se corta, y ficha, número y categoría quedan dentro del
 * anillo. El giro de la ruleta no cambia la maquetación, así que se mide sin él.
 */
async function todoCabe(p: Page, categorias: readonly string[] = CATEGORIAS) {
  const fallos = await p.evaluate(async (lista) => {
    const cajas = [...document.querySelectorAll<HTMLElement>('main [data-ajuste]')];
    const centro = document.querySelector<HTMLElement>('[data-centro]')!;
    const plato = centro.parentElement!;
    const numero = centro.querySelector<HTMLElement>('[role="timer"]')!;
    plato.style.cssText = 'rotate: none; transition: none';
    const originales = cajas.map((c) => c.firstElementChild!.textContent);
    const malos: string[] = [];
    for (const categoria of lista) {
      for (const c of cajas) c.firstElementChild!.textContent = categoria;
      await Promise.resolve();
      // El latido no cuenta: se mide el texto en reposo.
      numero.style.animation = 'none';
      for (const c of cajas) {
        const t = c.firstElementChild as HTMLElement;
        if (t.scrollWidth > c.clientWidth || t.offsetHeight > c.clientHeight) malos.push(`cortada: ${categoria}`);
        if (parseFloat(t.style.fontSize) < 12) malos.push(`ilegible (${t.style.fontSize}): ${categoria}`);
      }
      // El número, medido por su tinta y con el aumento de los últimos segundos, no pisa la categoría.
      const estilo = getComputedStyle(numero);
      const lapiz = document.createElement('canvas').getContext('2d')!;
      lapiz.font = `${estilo.fontWeight} ${estilo.fontSize} ${estilo.fontFamily}`;
      const tinta = lapiz.measureText('0123456789');
      const desdeElMedio =
        (tinta.fontBoundingBoxAscent - tinta.fontBoundingBoxDescent) / 2 + tinta.actualBoundingBoxDescent;
      const pie = numero.offsetTop + desdeElMedio * 1.07;
      const enCentro = centro.querySelector<HTMLElement>('[data-ajuste]')!;
      const texto = enCentro.firstElementChild as HTMLElement;
      const techo = enCentro.offsetTop + (enCentro.clientHeight - texto.offsetHeight) / 2;
      if (pie > techo) malos.push(`el número pisa la categoría por ${Math.round(pie - techo)}px: ${categoria}`);
      const marco = centro.getBoundingClientRect();
      const [cx, cy] = [marco.x + marco.width / 2, marco.y + marco.height / 2];
      // Borde interior del anillo.
      const radio = marco.width * 0.46;
      for (const e of centro.querySelectorAll<HTMLElement>('p, [data-ajuste] span')) {
        const rango = document.createRange();
        rango.selectNodeContents(e);
        const letra = parseFloat(getComputedStyle(e).fontSize);
        // La ficha trae texto oculto para el lector de pantalla: se mide su caja.
        const cajasDeTexto = e.querySelector('.oculto') ? [e.getBoundingClientRect()] : [...rango.getClientRects()];
        for (const r of cajasDeTexto) {
          // En el número la caja de línea sobra por arriba y abajo: cuentan los dígitos.
          const alto = e === numero ? letra * 0.74 * (parseFloat(getComputedStyle(e).scale) || 1) : r.height * 0.8;
          const lejos = Math.hypot(Math.abs(r.x + r.width / 2 - cx) + r.width / 2, Math.abs(r.y + r.height / 2 - cy) + alto / 2);
          if (lejos > radio) malos.push(`fuera del círculo por ${Math.round(lejos - radio)}px: ${e.textContent}`);
        }
      }
    }
    cajas.forEach((c, i) => (c.firstElementChild!.textContent = originales[i]!));
    plato.style.cssText = '';
    numero.style.animation = '';
    return [...new Set(malos)];
  }, categorias);
  expect(fallos).toEqual([]);
}

/** Capturas a mitad de la animación, siempre en el mismo instante. */
async function fotoEnVuelo(p: Page, nombre: string, ms: number) {
  await p.evaluate((ms) => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = ms;
    }
  }, ms);
  await p.screenshot({ path: `${CAPTURAS}/mesa-${nombre}.png` });
}

test('el selector presenta los dos modos y lleva a cada uno', async ({ page, vigia }) => {
  // Sin dirección de sala ni de modo, es lo primero que se ve.
  await page.goto('zas/');
  const modal = page.getByRole('dialog', { name: '¿Cómo quieren jugar?' });
  await expect(modal.getByRole('button')).toHaveCount(2);
  await expect(modal.getByRole('button', { name: /En la mesa/ })).toBeFocused();
  await foto(page, '1-selector');
  await page.setViewportSize({ width: 1280, height: 800 });
  await foto(page, '1b-selector-escritorio');
  await page.setViewportSize({ width: 640, height: 360 });
  await foto(page, '1c-selector-apaisado');
  await page.setViewportSize({ width: 360, height: 640 });
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

  expect(vigia).toEqual([]);
  // Las salas piden cuenta.
  const puerta = page.getByRole('heading', { level: 1, name: 'Entra para jugar en salas' });
  // Con el teclado: la segunda tarjeta lleva a las salas, y Esc también.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(puerta).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#salas');
  await page.evaluate(() => (location.hash = '#modos'));
  await page.keyboard.press('Escape');
  await expect(puerta).toBeVisible();

  await page.evaluate(() => (location.hash = '#modos'));
  await page.getByRole('button', { name: /En la mesa/ }).tap();
  await expect(page.getByRole('heading', { level: 1, name: 'En la mesa' })).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#mesa');
  // Solo las salas intentan cargar el script de Google, que aquí no sale.
  expect(new Set(vigia.splice(0))).toEqual(new Set(['https://accounts.google.com/gsi/client']));
  await boton(page, 'Volver').click();
  await expect(modal).toBeVisible();
  // El lobby sí intenta conectarse a Firebase: se cortó y no cuenta como fallo.
  vigia.length = 0;
});

test('partida completa a 3 puntos, sin conexión una vez cargada', async ({ page, context }) => {
  await abrir(page, 4);
  await expect(page.getByRole('listitem')).toHaveCount(4);
  expect((await marcas(page)).contextos, 'sin audio antes de tocar').toBe(0);
  await foto(page, '2-preparacion');
  // En 360x640 la preparación entra entera.
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(640);
  await boton(page, '2').click();
  await context.setOffline(true);
  await boton(page, 'Empezar').click();

  await fase(page, 'cuenta');
  await correr(page, 600);
  await fotoEnVuelo(page, '3a-categoria-golpe', 120);
  await foto(page, '3a-categoria');
  await correr(page, 1_100);
  for (const numero of ['3', '2', '1']) {
    await expect(page.getByRole('group', { name: 'Cuenta' }).getByText(numero, { exact: true })).toBeVisible();
    await fotoEnVuelo(page, `3b-cuenta-${numero}-cae`, 160);
    await fotoEnVuelo(page, `3b-cuenta-${numero}`, 520);
    await correr(page, 1_000);
  }
  await expect(page.getByText('¡ZAS!', { exact: true })).toBeVisible();
  await fotoEnVuelo(page, '3c-zas-cae', 130);
  await fotoEnVuelo(page, '3c-zas', 380);
  await correr(page, 700);
  await fase(page, 'turno');
  expect((await marcas(page)).contextos).toBe(1);
  // Tres notas de cuenta y las dos del "¡ZAS!".
  expect((await marcas(page)).sonidos).toBeGreaterThanOrEqual(5);

  // Gana el 2: en las rondas 1 y 3 empieza el 1 y cae; en la 2 empieza el 2, juega y cae el 1.
  for (let ronda = 1; ronda <= 3; ronda++) {
    if (ronda === 2) await decir(page, 'A');
    await agotar(page);
    await correr(page, 2_600);
    if (ronda < 3) {
      await fase(page, 'finRonda');
      await expect(page.getByText('Punto para J2')).toBeVisible();
      if (ronda === 1) {
        await correr(page, 100);
        await foto(page, '6b-punto');
      }
      await correr(page, 700);
      await boton(page, 'Siguiente ronda').click();
      await correr(page, 5_400);
      await fase(page, 'turno');
    }
  }
  await fase(page, 'finPartida');
  await expect(page.getByText('¡Gana J2!')).toBeVisible();
  await correr(page, 700);
  // Con el confeti cayendo: detener las animaciones lo dejaría fuera de la pantalla.
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${CAPTURAS}/mesa-7-victoria.png` });
  await sinFallos(page, 'victoria');
  await boton(page, 'Otra partida').click();
  await fase(page, 'cuenta');
});

test('turno, últimos segundos, eliminación y "No vale"', async ({ page }) => {
  await empezar(page, 3);
  await letrasTocables(page);
  await controlesEnPantalla(page);
  await expect(boton(page, 'No vale')).toHaveCount(0);

  await correr(page, 2_000);
  await expect(contador(page)).toHaveText('8');
  await decir(page, 'M');
  await expect(contador(page)).toHaveText('10');
  await expect(page.getByRole('status')).toContainText('Turno de Jugador 2 (magenta)');
  await decir(page, 'C');
  await correr(page, 1_000);
  await foto(page, '4-turno');

  await boton(page, 'No vale').tap();
  await expect(letra(page, 'C')).toBeVisible();
  await expect(usada(page, 'M')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Turno de Jugador 2');
  await expect(contador(page)).toHaveText('10');

  await correr(page, 7_300);
  await expect(contador(page)).toHaveText('3');
  await foto(page, '5-ultimos-segundos');
  const antes = (await marcas(page)).sonidos;
  await correr(page, 2_500);
  // El tictac acelera: en los últimos 3 s suena bastante más de una vez por segundo.
  expect((await marcas(page)).sonidos - antes).toBeGreaterThanOrEqual(6);

  await correr(page, 300);
  await fase(page, 'eliminado');
  await expect(page.getByText('Jugador 2 (magenta) queda fuera')).toBeVisible();
  await correr(page, 100);
  await foto(page, '6-eliminacion');
  await correr(page, 2_600);
  await fase(page, 'turno');
  await expect(page.getByRole('status')).toContainText('Jugador 3');
  await expect(page.getByRole('listitem', { name: 'Jugador 2 (magenta): 0 de 3, fuera' })).toBeVisible();
});

test('"No vale" sobre el "¡ZAS!" revive al eliminado', async ({ page }) => {
  await empezar(page);
  await decir(page, 'A');
  await agotar(page);
  await correr(page, 700);
  await boton(page, 'No vale').tap();
  await fase(page, 'turno');
  await expect(letra(page, 'A')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Turno de Jugador 1');
});

test('doble toque y otra letra justo tras el cambio de turno', async ({ page }) => {
  await empezar(page, 3);
  await correr(page, 300);
  await letra(page, 'A').tap();
  await usada(page, 'A').tap({ force: true });
  await letra(page, 'B').tap();
  await expect(letra(page, 'B')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Jugador 2');
  await correr(page, 300);
  await letra(page, 'B').tap();
  await expect(usada(page, 'B')).toBeVisible();

  // Con teclado también se juega.
  await correr(page, 300);
  await letra(page, 'D').press('Enter');
  await expect(usada(page, 'D')).toBeVisible();
  await expect(page.getByRole('status')).toContainText('Jugador 1');
});

test('pausa, pestaña oculta, salida con confirmación y silencio recordado', async ({ page }) => {
  await empezar(page);
  await correr(page, 2_100);
  await boton(page, 'Pausa').tap();
  await correr(page, 60_000);
  await expect(contador(page)).toHaveText('8');
  await boton(page, 'Seguir').tap();

  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('group', { name: 'Pausa' })).toBeVisible();
  await correr(page, 30_000);
  await fase(page, 'turno');
  await page.evaluate(() => Reflect.deleteProperty(document, 'hidden'));
  await boton(page, 'Seguir').tap();

  await boton(page, '🔊 Sonido').tap();
  const antes = (await marcas(page)).sonidos;
  await decir(page, 'A');
  await correr(page, 3_000);
  expect((await marcas(page)).sonidos).toBe(antes);

  await boton(page, 'Salir').tap();
  await preguntaCentrada(page);
  await boton(page, 'No').tap();
  await fase(page, 'turno');
  await boton(page, 'Pausa').tap();
  await page.getByRole('group', { name: 'Pausa' }).getByRole('button', { name: 'Salir' }).tap();
  await preguntaCentrada(page);
  await boton(page, 'Seguir').tap();
  await boton(page, 'Salir').tap();
  await boton(page, 'Sí, salir').tap();
  await expect(page.getByRole('heading', { level: 1, name: 'En la mesa' })).toBeVisible();

  await page.reload();
  await correr(page, 1_000);
  await boton(page, 'Empezar').click();
  await expect(page.getByRole('group', { name: 'Cuenta' })).toBeVisible();
  await correr(page, 2_000);
  expect((await marcas(page)).sonidos).toBe(0);
});

test('con las 20 letras usadas sale otra categoría', async ({ page }) => {
  await empezar(page, 3);
  const categoria = page.getByRole('status');
  const antes = (await categoria.innerText()).split('. ')[1];
  for (const l of LETRAS.slice(0, -1)) await decir(page, l);
  await correr(page, 300);
  await letra(page, 'V').tap();
  await fase(page, 'cuenta');
  await expect(categoria).not.toContainText(antes!);
  await correr(page, 5_400);
  await fase(page, 'turno');
  for (const l of LETRAS) await expect(letra(page, l)).toBeVisible();
});

for (const [nombre, width, height] of [
  ['360x640', 360, 640],
  ['640x360', 640, 360],
  ['tableta', 1024, 768],
  ['tableta-vertical', 768, 1024],
] as const) {
  test(`${nombre}: letras de 44 px sin encimarse y controles a mano`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await abrir(page, 8);
    await boton(page, 'Empezar').click();
    await correr(page, 600);
    await fotoEnVuelo(page, `8a-${nombre}-categoria`, 900);
    await correr(page, 1_100);
    await fotoEnVuelo(page, `8a-${nombre}-cuenta`, 520);
    await correr(page, 3_000);
    await fotoEnVuelo(page, `8a-${nombre}-zas`, 380);
    await correr(page, 700);
    await fase(page, 'turno');
    await letrasTocables(page);
    await decir(page, 'E');
    await correr(page, 1_000);
    await controlesEnPantalla(page);
    await foto(page, `8-${nombre}`);
    // Girada hacia un puesto de costado y con la categoría más larga posible.
    await decir(page, 'F');
    await correr(page, 500);
    await letrasTocables(page);
    await foto(page, `8b-${nombre}-girada`);
    await todoCabe(page);
    // Los ocho ángulos, con la categoría que toque y el número en reposo y en alarma.
    for (const l of ['G', 'H', 'I', 'J', 'L', 'M', 'N', 'O']) {
      await decir(page, l);
      await todoCabe(page, []);
      await todoCabe(page, [LARGA]);
    }
    await correr(page, 7_300);
    await todoCabe(page);
    await foto(page, `5b-${nombre}-ultimos-segundos`);
    await correr(page, 3_000);
    await fase(page, 'eliminado');
    await correr(page, 700);
    await controlesEnPantalla(page);
    await foto(page, `8c-${nombre}-eliminacion`);
    // Los demás caen hasta que alguien suma el punto.
    for (let i = 0; i < 10 && !(await page.locator('main[data-fase="finRonda"]').count()); i++) await correr(page, 12_600);
    await fase(page, 'finRonda');
    await correr(page, 700);
    await foto(page, `6c-${nombre}-punto`);
    await controlesEnPantalla(page);
  });
}

test('movimiento reducido y sin WebGL', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await empezar(page);
  await decir(page, 'A');
  await correr(page, 7_500);
  const quietas = await page.locator('main *').evaluateAll((e) => e.every((x) => getComputedStyle(x).animationName === 'none'));
  expect(quietas).toBe(true);
  await expect(contador(page)).toHaveText('3');
  await foto(page, '9-movimiento-reducido');
});

test('accesibilidad de preparación, cuenta, turno, pausa y eliminación', async ({ page }) => {
  await abrir(page, 3);
  await sinFallos(page, 'preparación');
  await boton(page, 'Empezar').click();
  await correr(page, 1_000);
  await sinFallos(page, 'cuenta');
  await correr(page, 5_400);
  await fase(page, 'turno');
  await decir(page, 'A');
  await sinFallos(page, 'turno');
  await boton(page, 'Pausa').tap();
  await sinFallos(page, 'pausa');
  await boton(page, 'Seguir').tap();
  await agotar(page);
  await correr(page, 200);
  await sinFallos(page, 'eliminación');
});

for (const ruta of ['zas/#mesa', 'impostor/']) {
  test(`${ruta} no pide cuenta ni descarga Firebase ni el script de Google (CI1)`, async ({ page, vigia }) => {
    const codigo: Promise<string>[] = [];
    page.on('response', (r) => r.url().endsWith('.js') && codigo.push(r.text()));
    await page.goto(ruta);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('button', { name: 'Continuar con Google' })).toHaveCount(0);
    for (const texto of await Promise.all(codigo)) expect(texto).not.toMatch(/firebaseio|identitytoolkit|accounts\.google\.com/);
    expect(codigo.length).toBeGreaterThan(0);
    expect(vigia).toEqual([]);
  });
}
