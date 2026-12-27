// Todo legible, sin desplazamiento lateral ni piezas encimadas (CI24), también con la letra ancha
// de respaldo y en el peor caso: 20 jugadores con nombres largos.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { CATEGORIAS, IDS } from '../../src/juegos/impostor/motor/categorias';
import type { Ajustes, Ronda } from '../../src/juegos/impostor/motor/motor';
import { BANCO } from '../../src/juegos/impostor/palabras';
import { boton, expect, lista, secreto, sembrar, test, unaRonda, unosAjustes } from './apoyo';

const ANCHOS = Array.from({ length: 20 }, (_, i) => `Wilhelmina W ${String(i).padStart(2, '0')}`);
const NORMALES = ['Maximiliano José', 'María Fernanda', 'Beto', 'Carla', 'Ana', 'Lucía', 'Pepe', 'Rosa'];
const PALABRA = 'electroencefalograma';

/** Lo que se sale a los lados, lo que se encima y los botones chicos. */
const faltas = (page: Page) =>
  page.evaluate(() => {
    const faltas: string[] = [];
    const raiz = document.querySelector('[data-fase]') ?? document.documentElement;
    if (raiz.scrollWidth > raiz.clientWidth) faltas.push(`lateral ${raiz.scrollWidth - raiz.clientWidth}`);
    const visible = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility === 'visible';
    for (const b of document.querySelectorAll('button, a[href], summary, input:not([type="checkbox"]), label')) {
      if (!visible(b)) continue;
      const r = b.getBoundingClientRect();
      if (r.height < 43.5 || r.width < 43.5) faltas.push(`chico ${b.textContent} ${r.width}x${r.height}`);
      if (r.left < -0.5 || r.right > innerWidth + 0.5) faltas.push(`fuera ${b.textContent}`);
    }
    // En la ronda, cada bloque en lo suyo y todo a la vista.
    if (raiz.hasAttribute('data-fase')) {
      if (raiz.scrollHeight > raiz.clientHeight + 1) faltas.push(`no cabe ${raiz.scrollHeight - raiz.clientHeight}`);
      const bloques = [...document.querySelector('main')!.children]
        .flatMap((e) => (e.querySelector(':scope > [data-carta]') ? [e.querySelector('[data-carta]')!] : [e]))
        .filter((e) => visible(e) && !e.classList.contains('oculto'));
      bloques.forEach((a, i) => {
        const ra = a.getBoundingClientRect();
        for (const b of bloques.slice(i + 1)) {
          const rb = b.getBoundingClientRect();
          const ancho = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
          const alto = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
          if (ancho > 1 && alto > 1) faltas.push(`encimados ${a.textContent?.slice(0, 20)} / ${b.textContent?.slice(0, 20)} ${alto}`);
        }
      });
      // Textos ajustados: dentro de su caja.
      for (const caja of document.querySelectorAll<HTMLElement>('[data-ajuste]')) {
        const letra = caja.firstElementChild as HTMLElement;
        if (letra.scrollWidth > caja.clientWidth || letra.offsetHeight > caja.clientHeight + 1) faltas.push(`cortado ${caja.textContent}`);
        if (parseFloat(letra.style.fontSize) < 10) faltas.push(`ilegible ${caja.textContent} ${letra.style.fontSize}`);
      }
    }
    return faltas;
  });

async function mirar(page: Page, que: string) {
  expect.soft(await faltas(page), que).toEqual([]);
}

async function recorrer(page: Page, nombres: string[], mas: Partial<Ronda> = {}, ajustes: Partial<Ajustes> = {}) {
  await page.clock.install();
  const todos = unosAjustes({ nombres, impostores: Math.min(3, nombres.length > 6 ? 3 : 1), ...ajustes });
  const impostores = nombres.length > 6 ? [0, 1, 5] : [1];
  const ronda = (parte: Partial<Ronda>) =>
    unaRonda({ nombres, impostores, palabra: PALABRA, categoria: 'ingredientes', empieza: 0, ...mas, ...parte });
  const abrir = async (r: Ronda | null) => {
    await sembrar(page, r, todos);
    await verdana(page);
  };

  await abrir(null);
  await mirar(page, 'preparación');
  await abrir(ronda({ pista: true, turno: 0 }));
  await mirar(page, 'tapada');
  const carta = await lista(page);
  await carta.focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(200);
  await expect(secreto(page)).toBeVisible();
  // El bloque del secreto, sin encimarse y dentro de la carta.
  const cajas = await secreto(page).locator(':scope > *').evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
  const marco = (await page.locator('[data-carta]').boundingBox())!;
  for (let i = 1; i < cajas.length; i++) expect.soft(cajas[i].top).toBeGreaterThanOrEqual(cajas[i - 1].bottom - 1);
  expect.soft(cajas.at(-1).bottom).toBeLessThanOrEqual(marco.y + marco.height * 0.5);
  await mirar(page, 'destapada');
  await page.clock.runFor(800);
  await page.keyboard.up('Space');
  await verdana(page);
  await mirar(page, 'entrega');

  await abrir(ronda({ fase: 'listos' }));
  await mirar(page, 'listos');
  await boton(page, 'Falta alguien').click();
  // La lista de nombres sí puede desplazarse por dentro.
  await mirar(page, 'repaso');
  await abrir(ronda({ fase: 'debate', debate: 3, fin: Date.now() + 180_000 }));
  await mirar(page, 'debate');
  await boton(page, 'Mantén para revelar').press('Enter');
  await mirar(page, 'pregunta');
  await abrir(ronda({ fase: 'debate', debate: 1, fin: 1 }));
  await mirar(page, 'tiempo');
  await abrir(ronda({ fase: 'revelada' }));
  await mirar(page, 'revelada');
}

const verdana = async (page: Page) => {
  // Los textos ajustados se calculan al pintar.
  await page.evaluate(() => new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(listo))));
};

/** Las entradas reales que más piden: la más larga, la de más palabras y la de la palabra suelta más larga. */
const entradas = IDS.flatMap((categoria) => BANCO[categoria].map((palabra) => ({ categoria, palabra })));
const mayor = (medida: (palabra: string) => number) => entradas.reduce((a, b) => (medida(b.palabra) > medida(a.palabra) ? b : a));
const EXIGENTES = [
  mayor((p) => p.length),
  mayor((p) => p.split(' ').length * 100 + p.length),
  mayor((p) => Math.max(...p.split(' ').map((una) => una.length))),
];

/** Antes de pintar nada, como en un equipo cuya letra es esa. */
test.beforeEach(async ({ page }) => {
  if (!test.info().title.includes('Verdana')) return;
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const estilo = document.head.appendChild(document.createElement('style'));
      estilo.textContent = '* { font-family: Verdana, sans-serif !important; }';
    });
  });
});

for (const [ancho, alto] of [[360, 640], [640, 360], [320, 568], [390, 844]] as const) {
  for (const letra of ['', ' con Verdana']) {
    test(`${ancho}×${alto}${letra}`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await recorrer(page, NORMALES);
    });
  }
}

test('20 jugadores de nombre ancho, 360×640 con Verdana', async ({ page }) => {
  await recorrer(page, ANCHOS);
});

test('sin mantener presionado, 360×640 y 640×360 con Verdana', async ({ page }) => {
  for (const [width, height] of [[360, 640], [640, 360]] as const) {
    await page.setViewportSize({ width, height });
    await sembrar(page, unaRonda(), unosAjustes({ sinMantener: true }));
    await verdana(page);
    await mirar(page, 'con Mostrar');
    await boton(page, 'Mostrar').click();
    await mirar(page, 'mostrada');
  }
});

// Poco alto: las líneas de ayuda del debate se ocultan y todo lo demás cabe.
for (const [ancho, alto] of [[320, 480], [360, 512], [568, 250]] as const) {
  for (const letra of ['', ' con Verdana']) {
    test(`debate con poco alto, ${ancho}×${alto}${letra}`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      await sembrar(page, unaRonda({ fase: 'debate', debate: 3, fin: Date.now() + 180_000, nombres: NORMALES, empieza: 0 }));
      await verdana(page);
      await expect(page.getByRole('listitem')).toHaveCount(0);
      await mirar(page, 'debate');
      await boton(page, 'Mantén para revelar').press('Enter');
      await mirar(page, 'pregunta');
    });
  }
}

for (const [ancho, alto] of [[320, 568], [360, 640], [640, 360]] as const) {
  for (const letra of ['', ' con Verdana']) {
    test(`las entradas más exigentes del banco, ${ancho}×${alto}${letra}`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: alto });
      for (const { categoria, palabra } of EXIGENTES) {
        await sembrar(page, unaRonda({ categoria, palabra, pista: true }));
        const carta = await lista(page);
        await carta.focus();
        await page.keyboard.down('Space');
        // Tal cual está en el banco, con la categoría debajo y todo dentro de la carta.
        await expect(secreto(page).locator('[data-ajuste]')).toHaveText(palabra, { useInnerText: true });
        await expect(secreto(page)).toContainText(CATEGORIAS[categoria]);
        const fin = (await secreto(page).locator('p').last().boundingBox())!;
        const marco = (await page.locator('[data-carta]').boundingBox())!;
        expect.soft(fin.y + fin.height, palabra).toBeLessThanOrEqual(marco.y + marco.height * 0.5);
        await mirar(page, `destapada ${palabra}`);
        await page.keyboard.up('Space');
        await sembrar(page, unaRonda({ categoria, palabra, fase: 'revelada' }));
        await mirar(page, `revelada ${palabra}`);
      }
    });
  }
}

test('accesibilidad sin faltas', async ({ page }) => {
  const sinFaltas = async (que: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), que).toEqual([]);
  };
  await sembrar(page, null);
  await sinFaltas('preparación');
  await sembrar(page, unaRonda());
  await sinFaltas('reparto');
  await sembrar(page, unaRonda({ fase: 'listos' }));
  await sinFaltas('listos');
  await sembrar(page, unaRonda({ fase: 'debate', debate: 3, fin: Date.now() + 180_000 }));
  await sinFaltas('debate');
  await boton(page, 'Opciones').click();
  await sinFaltas('opciones');
  await sembrar(page, unaRonda({ fase: 'revelada' }));
  await sinFaltas('revelada');
});
