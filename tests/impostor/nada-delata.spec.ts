// Impostor e inocente se ven, suenan y tardan igual (CI15). Misma ronda sembrada, distinto impostor.
import type { Page } from '@playwright/test';
import { dedos, expect, lista, punto, secreto, sembrar, test, unaRonda } from './apoyo';

const inocente = { impostores: [1] };
const impostor = { impostores: [0] };

async function destapar(page: Page, parte: Parameters<typeof unaRonda>[0]) {
  await sembrar(page, unaRonda(parte));
  const dedo = await dedos(page);
  await dedo.tocar(await punto(await lista(page)));
  await expect(secreto(page)).toBeVisible();
  // El fundido de entrada terminó.
  await expect.poll(() => secreto(page).evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  return dedo;
}

/** El árbol entero con sus estilos, sin los textos. */
const retrato = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('#raiz *')]
      .map((e) => {
        const estilo = getComputedStyle(e);
        const atributos = [...e.attributes].map((a) => `${a.name}=${a.value}`).join(' ');
        return `${e.tagName} ${atributos} | ${[...estilo].map((p) => `${p}:${estilo.getPropertyValue(p)}`).join(';')}`;
      })
      .join('\n'),
  );

const lugares = async (page: Page) =>
  Promise.all([0, 1].map(async (i) => (await secreto(page).locator('p').nth(i).boundingBox())!));

test('tapadas, las dos pantallas son idénticas byte a byte', async ({ page }) => {
  const fotos: Buffer[] = [];
  for (const parte of [inocente, impostor]) {
    await sembrar(page, unaRonda(parte));
    await lista(page);
    fotos.push(await page.screenshot({ animations: 'disabled' }));
  }
  expect(fotos[0]!.equals(fotos[1]!)).toBe(true);
});

for (const pista of [false, true]) {
  test(`destapadas solo cambia el texto${pista ? ', también con la pista puesta' : ''}`, async ({ page }) => {
    const vistas = [];
    for (const parte of [inocente, impostor]) {
      await destapar(page, { ...parte, pista });
      vistas.push({ retrato: await retrato(page), lugares: await lugares(page), detalle: await secreto(page).locator('p').nth(1).innerText() });
    }
    expect(vistas[1]!.retrato).toBe(vistas[0]!.retrato);
    for (const i of [0, 1]) {
      const [a, b] = [vistas[0]!.lugares[i]!, vistas[1]!.lugares[i]!];
      for (const lado of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(a[lado] - b[lado])).toBeLessThanOrEqual(1);
    }
    // La última línea es la misma para todos.
    expect(vistas[1]!.detalle).toBe(vistas[0]!.detalle);
    expect(vistas[0]!.detalle).toBe(pista ? 'Comidas y bebidas' : 'Que no se te note');
  });
}

test('control: una diferencia puesta a mano en la carta sí se nota', async ({ page }) => {
  await destapar(page, inocente);
  const antes = await retrato(page);
  await page.locator('[data-carta]').evaluate((e) => e.classList.add('distinta'));
  expect(await retrato(page)).not.toBe(antes);
});

test('la carta de "impostor" no brilla ni se apaga más que las demás', async ({ page }) => {
  const luz = async (parte: Parameters<typeof unaRonda>[0]) => {
    await destapar(page, parte);
    const foto = (await page.locator('[data-carta]').screenshot({ animations: 'disabled' })).toString('base64');
    return page.evaluate(async (datos) => {
      const imagen = new Image();
      imagen.src = `data:image/png;base64,${datos}`;
      await imagen.decode();
      const lienzo = document.createElement('canvas');
      lienzo.width = imagen.width;
      lienzo.height = imagen.height;
      const c = lienzo.getContext('2d')!;
      c.drawImage(imagen, 0, 0);
      const px = c.getImageData(0, 0, imagen.width, imagen.height).data;
      let suma = 0;
      for (let i = 0; i < px.length; i += 4) suma += 0.2126 * px[i]! + 0.7152 * px[i + 1]! + 0.0722 * px[i + 2]!;
      return suma / (px.length / 4);
    }, foto);
  };
  const palabras: number[] = [];
  for (const palabra of ['sol', 'mango', 'lechuza', 'arroz chaufa', 'fuegos artificiales']) palabras.push(await luz({ ...inocente, palabra }));
  const suya = await luz(impostor);
  const orden = [...palabras].sort((a, b) => a - b);
  expect(suya).toBeGreaterThanOrEqual(orden[0]!);
  expect(suya).toBeLessThanOrEqual(orden.at(-1)!);
  expect(Math.abs(suya - orden[2]!)).toBeLessThan(2);
});

test('suenan y vibran las mismas cosas', async ({ page }) => {
  await page.addInitScript(() => {
    const lista = ((window as any).sonado = [] as string[]);
    const original = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (valor, cuando) {
      lista.push(`nota ${valor}`);
      return original.call(this, valor, cuando);
    };
    navigator.vibrate = (patron) => (lista.push(`vibra ${patron}`), true);
  });
  const sonado: string[][] = [];
  for (const parte of [inocente, impostor]) {
    const dedo = await destapar(page, parte);
    await dedo.soltar();
    await expect(secreto(page)).toHaveCount(0);
    sonado.push(await page.evaluate(() => (window as any).sonado));
  }
  expect(sonado[0]!.length).toBeGreaterThan(3);
  expect(sonado[1]).toEqual(sonado[0]);
});
