import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { boton, campo, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, quieto, test } from './apoyo';

async function sala(persona: () => Promise<Page>, apodos: string[]) {
  const [primero, ...resto] = apodos;
  const anfitrion = await persona();
  const codigo = await crearSala(anfitrion, { apodo: primero });
  const paginas = [anfitrion];
  for (const apodo of resto) {
    const p = await persona();
    await entrarPorEnlace(p, codigo, apodo);
    await enSala(p);
    paginas.push(p);
  }
  await boton(anfitrion, 'Empezar partida').click();
  return paginas;
}

const usada = (p: Page, letra: string) => p.getByRole('listitem').filter({ hasText: new RegExp(`^${letra} usada$`) });

test('dos personas juegan una partida completa y empiezan otra', async ({ persona }) => {
  test.setTimeout(240_000);
  const paginas = await sala(() => persona(), ['Ana', 'Beto']);
  const [ana, beto] = paginas as [Page, Page];
  await expect(beto.getByRole('heading', { level: 1 })).toContainText('Categoría');

  let primera = true;
  for (;;) {
    let turno = await deQuienEsElTurno(paginas);
    if (turno === ana) {
      if (primera) {
        await escribir(ana, 'zorro');
        await expect(ana.getByRole('status').filter({ hasText: 'Esa letra no está en el disco' })).toBeAttached();
        await expect(campo(ana)).toHaveValue('zorro');
      }
      await escribir(ana, 'Ardilla');
      await expect(usada(beto, 'A')).toBeVisible();
      await expect(campo(ana)).toHaveValue('');
      primera = false;
      turno = beto;
    }
    // Beto deja correr su reloj.
    await expect(ana.getByText('¡Ganaste la partida!').or(ana.getByText('¡Ganaste la ronda!'))).toBeVisible({
      timeout: 40_000,
    });
    if (await ana.getByRole('heading', { name: '¡Ganaste la partida!' }).isVisible()) break;
    await expect(ana.getByText('¡Ganaste la ronda!')).toHaveCount(0);
  }

  await expect(beto.getByRole('heading', { name: '¡Ana gana la partida!' })).toBeVisible();
  await expect(beto.getByText('3 puntos', { exact: true })).toBeVisible();
  // La capa del ganador sale en los dos; a una se la cierra y la otra se va sola.
  const capa = (p: Page) => p.getByRole('dialog', { name: /^(¡Ganaste!|Gana)/ });
  await expect(capa(ana)).toContainText('¡Ganaste!');
  await expect(capa(beto)).toContainText('Ana');
  await capa(beto).getByRole('button', { name: 'Cerrar' }).click();
  await expect(capa(beto)).toHaveCount(0);
  await expect(capa(ana)).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page: beto }).analyze();
  expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await boton(ana, 'Cerrar sala').click();
  const desvio = await ana.getByRole('group', { name: '¿Cerrar la sala para todos?' }).evaluate((fila) => {
    const caja = fila.getBoundingClientRect();
    const izquierda = fila.firstElementChild!.getBoundingClientRect().left;
    const derecha = fila.lastElementChild!.getBoundingClientRect().right;
    return Math.abs((izquierda + derecha) / 2 - (caja.left + caja.right) / 2);
  });
  expect(desvio, 'desvío del centro, en px').toBeLessThan(2);
  await boton(ana, 'No').click();
  await boton(ana, 'Jugar otra partida').click();
  await expect(beto.getByText('Ronda 1')).toBeVisible();
  await expect(beto.getByText('3 puntos', { exact: true })).toHaveCount(0);
});

test('tres personas: impugnar, votar «no vale», reintentar y dejar valer', async ({ persona }) => {
  const paginas = await sala(() => persona(quieto), ['Ana', 'Beto', 'Caro']);
  const autor = await deQuienEsElTurno(paginas);
  const [juez, otro] = paginas.filter((p) => p !== autor) as [Page, Page];

  await escribir(autor, 'Burbuja');
  await juez.getByRole('button', { name: /Impugnar «Burbuja»/ }).click();
  await expect(otro.getByText('¿Vale «Burbuja»?')).toBeVisible();
  await expect(autor.getByText('Votan tu «Burbuja»')).toBeVisible();
  await expect(boton(autor, 'No vale')).toHaveCount(0);
  await boton(juez, 'No vale').click();
  await boton(otro, 'No vale').click();

  await expect(autor.getByText('¡Tu turno! (reintento)')).toBeVisible();
  await expect(otro.getByText('«Burbuja» no vale', { exact: false }).first()).toBeVisible();
  await expect(usada(otro, 'B')).toHaveCount(0);
  await escribir(autor, 'Burbuja');
  await expect(autor.getByText('Esa palabra ya fue rechazada', { exact: false }).first()).toBeAttached();
  await escribir(autor, 'Canoa');
  await expect(usada(otro, 'C')).toBeVisible();

  await juez.getByRole('button', { name: /Impugnar «Canoa»/ }).click();
  await boton(otro, 'Vale').click();
  await boton(juez, 'Vale').click();
  await expect(usada(juez, 'C')).toBeVisible();
  await expect(juez.getByText('«Canoa» vale', { exact: false }).first()).toBeVisible();
});

test('quien recarga en plena partida vuelve a su asiento; quien entra tarde mira', async ({ persona }) => {
  const paginas = await sala(() => persona(), ['Ana', 'Beto', 'Caro']);
  const [ana, beto] = paginas as [Page, Page];
  await deQuienEsElTurno(paginas);
  await beto.reload();
  await expect(beto.getByText('Beto (tú)')).toBeVisible();
  await expect(beto.getByRole('heading', { name: /Marcador/ })).toBeVisible();

  const tarde = await persona();
  const codigo = (await ana.getByText(/Sala [A-Z2-9]{6}/).innerText()).split('Sala ')[1]!;
  await entrarPorEnlace(tarde, codigo, 'Dani');
  await expect(tarde.getByText('Miras esta ronda', { exact: false }).first()).toBeVisible();

  await boton(ana, 'Expulsar a Caro').click();
  await boton(ana, 'Sí').click();
  await expect(paginas[2]!.getByRole('alert')).toContainText('te sacó');
  await expect(ana.getByText('Caro', { exact: true })).toHaveCount(0);
});
