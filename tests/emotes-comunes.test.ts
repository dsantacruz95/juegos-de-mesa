// La lista neón de la pieza común: lo que viaja por número y los dibujos que nombra.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { FRASES } from '../src/juegos/bichos/ui/listaDeEmotes';
import { FRASES_NEON } from '../src/ui/emotes/frasesNeon';
import { CARAS_NEON, DefinicionesNeon } from '../src/ui/emotes/neon';

it('cada cara neón tiene su dibujo', () => {
  const svg = renderToStaticMarkup(createElement(DefinicionesNeon));
  for (const { dibujo } of CARAS_NEON) expect(svg).toContain(`<symbol id="${dibujo}"`);
});

it('diez caras y doce frases: dejan libres los números desde el 22', () => {
  expect(CARAS_NEON).toHaveLength(10);
  expect(FRASES_NEON).toEqual(FRASES);
  expect(new Set(CARAS_NEON.map((c) => c.nombre)).size).toBe(10);
});
