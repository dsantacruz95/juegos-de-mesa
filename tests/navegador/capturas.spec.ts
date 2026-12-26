// Capturas para revisar el aspecto. Solo con `CAPTURAS=<carpeta>`.
import type { Page } from '@playwright/test';
import { boton, campo, crearSala, deQuienEsElTurno, enSala, entrarPorEnlace, escribir, expect, test, irAlLobby } from './apoyo';

const CARPETA = process.env.CAPTURAS;
test.skip(!CARPETA, 'Solo al pedir capturas');

const foto = (p: Page, nombre: string) => p.screenshot({ path: `${CARPETA}/${nombre}.png` });

for (const [tamano, viewport] of [
  ['escritorio', { width: 1280, height: 800 }],
  ['360', { width: 360, height: 640 }],
] as const) {
  test(`capturas ${tamano}`, async ({ persona }) => {
    test.setTimeout(240_000);
    const vista = { viewport, hasTouch: tamano === '360', timezoneId: 'America/Lima' };
    const yo = await persona(vista);
    const [beto, caro] = [await persona(), await persona()];
    await yo.goto('');
    await foto(yo, `${tamano}-1-portada`);

    for (const [p, titulo, apodo, clave] of [
      [beto, 'Sobremesa del domingo', 'Beto', ''],
      [caro, 'Solo primos', 'Caro', 'primos'],
    ] as const) {
      await crearSala(p, { titulo, apodo, clave });
    }
    await irAlLobby(yo);
    await expect(yo.getByText('2 salas abiertas')).toBeVisible();
    await foto(yo, `${tamano}-2-lobby`);

    const codigo = await crearSala(yo, { titulo: 'Los viernes', apodo: 'Ana' });
    const [dani, eli] = [await persona(), await persona()];
    await entrarPorEnlace(dani, codigo, 'Dani');
    await enSala(dani);
    await entrarPorEnlace(eli, codigo, 'Eli');
    await enSala(eli);
    await expect(yo.getByRole('heading', { name: 'Jugadores (3/8)' })).toBeVisible();
    await foto(yo, `${tamano}-3-sala-de-espera`);

    await boton(yo, 'Empezar partida').click();
    const paginas = [yo, dani, eli];
    const palabras = ['Manzana', 'Pera', 'Sandía'];
    for (const palabra of palabras) await escribir(await deQuienEsElTurno(paginas), palabra);
    await deQuienEsElTurno(paginas);
    await campo(yo).fill('Toronja');
    await foto(yo, `${tamano}-4-partida`);
    if (tamano === '360') {
      await yo.setViewportSize({ width: 360, height: 300 });
      await campo(yo).focus();
      await foto(yo, '360-4b-partida-teclado-abierto');
      await yo.setViewportSize(viewport);
    }

    // Las ventanas duran 5 s: se impugna una palabra recién enviada, de otra persona.
    let autor = await deQuienEsElTurno(paginas);
    if (autor === yo) {
      await escribir(yo, 'Toronja');
      autor = await deQuienEsElTurno(paginas.slice(1));
    }
    await escribir(autor, 'Uva');
    const juez = paginas.find((p) => p !== autor && p !== yo)!;
    await juez.getByRole('button', { name: /Impugnar «Uva»/ }).click();
    await expect(yo.getByText('¿Vale «Uva»?')).toBeVisible();
    await foto(yo, `${tamano}-5-votacion`);
    for (const p of paginas) {
      if (await boton(p, 'Vale').isVisible()) await boton(p, 'Vale').click();
    }

    // Hasta el final: Ana responde y los demás dejan correr el reloj.
    const final = yo.getByRole('heading', { name: '¡Ganaste la partida!' });
    const reserva = ['Fresa', 'Higo', 'Kiwi', 'Lima', 'Naranja', 'Banana', 'Durazno', 'Granada', 'Coco'];
    await expect
      .poll(
        async () => {
          if (await yo.getByText('¡Tu turno!').isVisible()) {
            for (const palabra of reserva) {
              if (!(await yo.getByText('¡Tu turno!').isVisible())) break;
              await escribir(yo, palabra);
              await yo.waitForTimeout(150);
            }
          }
          return final.isVisible();
        },
        { timeout: 200_000, intervals: [500] },
      )
      .toBe(true);
    await foto(yo, `${tamano}-6-final`);
  });
}
