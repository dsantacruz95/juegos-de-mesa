import type { Page } from '@playwright/test';
import { boton, campo, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, test, irAlLobby } from './apoyo';

async function partida(persona: () => Promise<Page>) {
  const [ana, beto] = [await persona(), await persona()];
  const codigo = await crearSala(ana);
  await entrarPorEnlace(beto, codigo, 'Beto');
  await enSala(beto);
  await boton(ana, 'Empezar partida').click();
  return [ana, beto] as const;
}

const medidas = (p: Page) =>
  p.evaluate(() => (document.querySelector('[data-escena] > div:last-child') as any).escena.medidas());

const ocultar = (p: Page, oculta: boolean) =>
  p.evaluate((si) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
    document.dispatchEvent(new Event('visibilitychange'));
  }, oculta);

/** Cuadros dibujados en medio segundo. */
async function dibujados(p: Page) {
  const antes = (await medidas(p)).cuadros;
  await p.waitForTimeout(500);
  return (await medidas(p)).cuadros - antes;
}

test('la escena 3D aparece, se detiene oculta o compacta y atiende el movimiento reducido en vivo', async ({ persona }) => {
  const [ana] = await partida(persona);
  await expect(ana.locator('[data-escena="3d"]')).toBeVisible();
  const lienzo = ana.locator('[data-escena] canvas');
  await expect(lienzo).toHaveCount(1);
  await expect(ana.locator('[data-escena]')).toHaveAttribute('aria-hidden', 'true');
  expect(await lienzo.evaluate((c) => getComputedStyle(c.parentElement!).pointerEvents)).toBe('none');

  await ocultar(ana, true);
  await ana.waitForTimeout(200);
  expect(await dibujados(ana)).toBe(0);
  await ocultar(ana, false);

  await ana.setViewportSize({ width: 360, height: 300 });
  await expect(ana.locator('[data-escena]')).toBeHidden();
  await ana.waitForTimeout(200);
  expect(await dibujados(ana)).toBe(0);
  await ana.setViewportSize({ width: 1280, height: 800 });
  await expect(lienzo).toBeVisible();

  await ana.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(async () => (await medidas(ana)).movimientoReducido).toBe(true);
  expect((await medidas(ana)).particulas).toBe(0);
  await ana.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await medidas(ana)).movimientoReducido).toBe(false);
});

test('si se pierde el contexto queda el disco 2D y la partida sigue', async ({ persona }) => {
  const paginas = await partida(persona);
  const [ana, beto] = paginas;
  await expect(ana.locator('[data-escena="3d"]')).toBeVisible();
  await ana.locator('[data-escena] canvas').evaluate((c: HTMLCanvasElement) =>
    c.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
  );
  await expect(ana.locator('[data-escena="2d"] svg')).toBeVisible();
  await expect(ana.locator('[data-escena] canvas')).toHaveCount(0);
  const turno = await deQuienEsElTurno([...paginas]);
  await escribir(turno, 'Mango');
  await expect((turno === ana ? beto : ana).getByRole('listitem').filter({ hasText: /^M usada$/ })).toBeVisible();
});

test('sin WebGL se juega con el disco 2D', async ({ persona }) => {
  const sinWebgl = async () => {
    const p = await persona();
    await p.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
        return tipo.startsWith('webgl') ? null : (original as any).call(this, tipo, ...resto);
      } as typeof original;
    });
    return p;
  };
  const paginas = await partida(sinWebgl);
  const turno = await deQuienEsElTurno([...paginas]);
  await expect(turno.locator('[data-escena="2d"] svg')).toBeVisible();
  await expect(turno.locator('canvas')).toHaveCount(0);
  if (process.env.CAPTURAS) {
    for (const [nombre, ancho, alto] of [['escritorio', 1280, 800], ['360', 360, 640]] as const) {
      await turno.setViewportSize({ width: ancho, height: alto });
      await turno.screenshot({ path: `${process.env.CAPTURAS}/${nombre}-4c-disco-2d-sin-webgl.png` });
    }
    await turno.setViewportSize({ width: 1280, height: 800 });
  }
  await escribir(turno, 'Mango');
  await expect(campo(turno)).toHaveValue('');
});

test('las animaciones terminan y entrar y salir 10 veces no deja nada en memoria', async ({ persona }) => {
  const p = await persona();
  await irAlLobby(p);
  const resultado = await p.evaluate(async () => {
    const { crearEscena } = await import('/src/juegos/zas/escena/escena.ts' as string);
    const letras = Object.fromEntries([...'ABCDEFGHIJLMNOPRSTUV'].map((l) => [l, null]));
    const estado = { partida: { letras, orden: ['a', 'b', 'c'], vivos: ['a', 'b', 'c'] }, apurado: false };
    const usadas = { ...estado, partida: { ...estado.partida, letras: { ...letras, C: 1 }, vivos: ['a', 'b'] } };
    const vueltas = [];
    const animaciones: Record<string, boolean> = {};

    for (let vuelta = 0; vuelta < 10; vuelta++) {
      const canvas = document.body.appendChild(document.createElement('canvas'));
      canvas.style.cssText = 'width:400px;height:300px';
      let t = 0;
      const escena = crearEscena(canvas, { calidad: 'alta', movimientoReducido: false, ahora: () => t });
      escena.pausar(true);
      escena.redimensionar();
      escena.actualizar(estado);
      escena.dibujar();
      escena.actualizar(usadas);
      for (const [nombre, suceso, dura] of [
        ['apagar', { id: 1, tipo: 'letra_apagada', letra: 'C', jugadorId: 'a' }, 400],
        ['eliminar', { id: 2, tipo: 'eliminado', jugadorId: 'c', motivo: 'tiempo' }, 700],
        ['ganar', { id: 3, tipo: 'gana_ronda', jugadorId: 'a' }, 1500],
      ] as const) {
        escena.animar(suceso);
        t += dura / 2;
        escena.dibujar();
        const enMarcha = escena.medidas().animando;
        t += dura * 2;
        escena.dibujar();
        escena.dibujar();
        animaciones[nombre] = enMarcha && !escena.medidas().animando;
      }
      const antes = escena.medidas();
      escena.liberar();
      const despues = escena.medidas();
      vueltas.push({ usaba: antes.geometrias, texturasAntes: antes.texturas, ...despues });
      canvas.remove();
    }
    return { vueltas, animaciones };
  });

  expect(resultado.animaciones).toEqual({ apagar: true, eliminar: true, ganar: true });
  for (const vuelta of resultado.vueltas) {
    expect(vuelta.usaba).toBeGreaterThan(0);
    expect({ geometrias: vuelta.geometrias, texturas: vuelta.texturas }).toEqual({ geometrias: 0, texturas: 0 });
  }
});
