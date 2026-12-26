// Un estado incoherente del anfitrión no rompe la pantalla.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { Situacion } from '../src/juegos/zas/ui/Situacion';
import { Mesa } from './apoyo';

it('una votación sobre una jugada que no está no deja la pantalla en blanco', () => {
  const m = new Mesa(3);
  const partida = { ...m.p, votacion: { id: 1, jugadaId: 999, limite: 10_000, votaron: [] } };
  const mesa = { estado: { jugadores: m.estado.jugadores }, yo: 'B', tiempo: () => 0 };
  const html = renderToStaticMarkup(createElement(Situacion, { mesa: mesa as never, partida }));
  expect(html).toContain('Turno de A');
});
