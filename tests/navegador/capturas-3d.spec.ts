// Capturas de la escena 3D: en juego y cuadro a cuadro por animación. Solo con `CAPTURAS=<carpeta>`.
import type { Page } from '@playwright/test';
import { boton, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, test, irAlLobby } from './apoyo';

const CARPETA = process.env.CAPTURAS;
test.skip(!CARPETA, 'Solo al pedir capturas');

const foto = (p: Page, nombre: string) => p.screenshot({ path: `${CARPETA}/3d-${nombre}.png` });
const TAMANOS = [
  ['escritorio', { width: 1280, height: 800 }, { columnas: 2, ancho: 630, alto: 390 }],
  ['360', { width: 360, height: 640 }, { columnas: 1, ancho: 344, alto: 208 }],
] as const;

/** Cada cuadro es una escena propia con el reloj parado en un instante de la animación. */
async function cuadros(p: Page, momento: string, instantes: number[], celda: (typeof TAMANOS)[number][2], calidad = 'alta') {
  await p.evaluate(
    async ({ momento, instantes, celda, calidad }) => {
      const ventana = window as any;
      for (const escena of ventana.escenas ?? []) escena.liberar();
      const { crearEscena } = await import('/src/juegos/zas/escena/escena.ts' as string);
      document.body.innerHTML = '';
      document.body.style.cssText = `display:grid;grid-template-columns:repeat(${celda.columnas},${celda.ancho}px);gap:8px;padding:6px;margin:0`;
      const libres = Object.fromEntries([...'ABCDEFGHIJLMNOPRSTUV'].map((l) => [l, null]));
      const orden = ['a', 'b', 'c', 'd'];
      const antes = { partida: { letras: { ...libres, E: 1, P: 2, S: 3 }, orden, vivos: orden }, apurado: false };
      const despues = {
        apagar: { ...antes, partida: { ...antes.partida, letras: { ...antes.partida.letras, C: 4 } } },
        devolver: { ...antes, partida: { ...antes.partida, letras: { ...antes.partida.letras, P: null } } },
        alarma: { ...antes, apurado: true },
        eliminar: { ...antes, partida: { ...antes.partida, vivos: ['a', 'c', 'd'] } },
        ganar: antes,
        reposo: antes,
      }[momento]!;
      const suceso = {
        apagar: { id: 9, tipo: 'letra_apagada', letra: 'C', jugadorId: 'a' },
        devolver: { id: 9, tipo: 'letra_devuelta', letra: 'P' },
        alarma: null,
        eliminar: { id: 9, tipo: 'eliminado', jugadorId: 'b', motivo: 'tiempo' },
        ganar: { id: 9, tipo: 'gana_partida', jugadorId: 'a' },
        reposo: null,
      }[momento];
      ventana.escenas = instantes.map((instante) => {
        const marco = document.body.appendChild(document.createElement('figure'));
        marco.style.cssText = 'margin:0';
        const canvas = marco.appendChild(document.createElement('canvas'));
        canvas.style.cssText = `display:block;width:${celda.ancho}px;height:${celda.alto - 18}px;mix-blend-mode:screen`;
        marco.appendChild(document.createElement('figcaption')).textContent = `${momento} · ${instante} ms`;
        let t = 0;
        const escena = crearEscena(canvas, { calidad: calidad as 'alta', movimientoReducido: false, ahora: () => t });
        escena.pausar(true);
        escena.redimensionar();
        escena.actualizar(antes);
        escena.dibujar();
        t = 1_000;
        escena.actualizar(despues);
        if (suceso) escena.animar(suceso);
        // Paso a paso, para que las chispas sigan su recorrido.
        for (let paso = 0; paso <= instante; paso += 40) {
          t = 1_000 + paso;
          escena.dibujar();
        }
        t = 1_000 + instante;
        escena.dibujar();
        return escena;
      });
    },
    { momento, instantes, celda, calidad },
  );
}

for (const [tamano, viewport, celda] of TAMANOS) {
  test(`cuadros por animación, ${tamano}`, async ({ persona }) => {
    const p = await persona({ viewport });
    await irAlLobby(p);
    const tres = celda.columnas === 1;
    for (const [momento, instantes] of [
      ['apagar', [0, 120, 240, 400]],
      ['devolver', [0, 100, 200, 300]],
      ['alarma', [0, 250, 500, 750]],
      ['eliminar', [40, 200, 440, 700]],
      ['ganar', [200, 600, 1000, 1500]],
    ] as const) {
      await cuadros(p, momento, instantes.slice(tres ? 1 : 0), celda);
      await foto(p, `${tamano}-${momento}`);
    }
    await cuadros(p, 'reposo', [0], celda, 'baja');
    await foto(p, `${tamano}-calidad-baja`);
  });

  test(`escena en la partida y en la victoria, ${tamano}`, async ({ persona }) => {
    test.setTimeout(240_000);
    const ana = await persona({ viewport, hasTouch: tamano === '360' });
    const beto = await persona();
    const codigo = await crearSala(ana);
    await entrarPorEnlace(beto, codigo, 'Beto');
    await enSala(beto);
    await boton(ana, 'Empezar partida').click();
    await expect(ana.locator('[data-escena="3d"]')).toBeVisible();
    console.log(
      'renderizador:',
      await ana.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2')!;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      }),
    );

    // Ana responde y Beto deja correr su reloj, hasta que Ana gane.
    const palabras = ['Ardilla', 'Burro', 'Cabra', 'Delfín', 'Erizo', 'Foca', 'Gato'];
    let fotos = 0;
    const final = ana.getByRole('heading', { name: '¡Ganaste la partida!' });
    while (!(await final.isVisible())) {
      const turno = await deQuienEsElTurno([ana, beto]);
      if (turno === ana) {
        await escribir(ana, palabras.shift()!);
        if (fotos++ === 0) {
          await turno.waitForTimeout(600);
          await foto(ana, `${tamano}-partida`);
          console.log(tamano, 'calidad en partida:', await ana.evaluate(() => (document.querySelector('[data-escena] > div:last-child') as any).escena.medidas().calidad));
        }
      }
      await expect(ana.getByText('¡Ganaste la ronda!').or(final)).toBeVisible({ timeout: 40_000 });
      await expect(ana.getByText('¡Ganaste la ronda!')).toHaveCount(0);
    }
    await ana.waitForTimeout(500);
    await foto(ana, `${tamano}-final`);
    expect(await ana.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}
