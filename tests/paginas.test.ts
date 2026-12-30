// Lo que cada página publicada dice sin ejecutar nada: es lo que leen los buscadores y quien comparte un enlace.
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { BANCO } from '../src/juegos/trivia/preguntas';

const SITIO = 'https://ejemplo.test/juegos';
const MARCA = 'Los Juegos de Viti';
const PAGINAS = [
  ['', MARCA],
  ['zas/', `¡Zas! · ${MARCA}`],
  ['bichos/', `BICHOS · ${MARCA}`],
  ['bingo/', `BINGO · ${MARCA}`],
  ['impostor/', `El Impostor · ${MARCA}`],
  ['ocho-locos/', `Ocho locos · ${MARCA}`],
  ['ludo/', `Ludo · ${MARCA}`],
  ['trivia/', `Trivia · ${MARCA}`],
  ['privacidad/', `Privacidad · ${MARCA}`],
] as const;

const dist = mkdtempSync(join(tmpdir(), 'paginas-'));
const leer = (ruta: string) => readFileSync(join(dist, ruta), 'utf8');
const dato = (html: string, clave: string) => html.match(new RegExp(`<meta (?:name|property)="${clave}" content="([^"]*)"`))?.[1];

beforeAll(async () => {
  const antes = process.env.SITIO;
  process.env.SITIO = SITIO;
  try {
    await build({ configFile: resolve(import.meta.dirname, '../vite.config.ts'), logLevel: 'silent', build: { outDir: dist, emptyOutDir: true } });
  } finally {
    if (antes === undefined) delete process.env.SITIO;
    else process.env.SITIO = antes;
  }
}, 120_000);
afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe('páginas construidas', () => {
  it('cada una tiene su título, su descripción, su dirección y la tarjeta', () => {
    const descripciones = new Set<string>();
    for (const [ruta, titulo] of PAGINAS) {
      const html = leer(`${ruta}index.html`);
      expect(html.match(/<title>(.*)<\/title>/)![1], ruta).toBe(titulo);
      expect(html.match(/<link rel="canonical" href="([^"]*)"/)![1]).toBe(`${SITIO}/${ruta}`);
      for (const red of ['og', 'twitter']) {
        expect(dato(html, `${red}:title`), ruta).toBe(titulo);
        expect(dato(html, `${red}:image`), ruta).toBe(`${SITIO}/tarjeta.png`);
      }
      expect(dato(html, 'og:url')).toBe(`${SITIO}/${ruta}`);
      expect(dato(html, 'og:site_name')).toBe(MARCA);
      expect(dato(html, 'theme-color')).toMatch(/^#[0-9a-f]{6}$/);
      expect(html).toContain('icono.svg');
      expect(html.match(/<title>/g)).toHaveLength(1);
      descripciones.add(dato(html, 'description')!);
    }
    expect(descripciones.size).toBe(PAGINAS.length);
  });

  it('el panel no sale en buscadores, no se anuncia y ninguna página lleva a él', () => {
    const html = leer('panel/index.html');
    expect(dato(html, 'robots')).toBe('noindex');
    expect(html).not.toMatch(/rel="canonical"|og:/);
    for (const [ruta] of PAGINAS) {
      expect(dato(leer(`${ruta}index.html`), 'robots'), ruta).toBeUndefined();
      expect(leer(`${ruta}index.html`), ruta).not.toContain('panel');
    }
    for (const archivo of readdirSync(join(dist, 'assets'))) if (archivo.endsWith('.js')) expect(leer(`assets/${archivo}`), archivo).not.toMatch(/["'`/]panel\/["'`]/);
  });

  it('la tarjeta mide 1200 × 630 y es liviana', () => {
    const png = readFileSync(join(dist, 'tarjeta.png'));
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(png.length).toBeLessThan(150_000);
    expect(statSync(join(dist, 'icono-180.png')).size).toBeLessThan(20_000);
  });

  it('la 404 sirve desde cualquier profundidad', () => {
    const html = leer('404.html');
    expect(html).toContain('<meta name="robots" content="noindex">');
    expect(html).toContain(`<a href="${SITIO}/">`);
    // Ni código ni rutas relativas a la página.
    expect(html).not.toMatch(/<script|\ssrc=|href="(?!https:|#)/);
    expect(html).toContain('aria-label="Los Juegos de Viti"');
  });

  it('las preguntas de Trivia van en un archivo aparte, que ninguna página carga al abrir', () => {
    const scripts = readdirSync(join(dist, 'assets')).filter((a) => a.endsWith('.js'));
    const conPreguntas = new Set(Object.values(BANCO).map(([p]) => scripts.find((a) => leer(`assets/${a}`).includes(p!.texto))));
    expect(conPreguntas).not.toContain(undefined);
    for (const [ruta] of PAGINAS) {
      const html = leer(`${ruta}index.html`);
      for (const archivo of conPreguntas) expect(html, ruta).not.toContain(archivo);
      for (const [, principal] of html.matchAll(/assets\/([\w.-]+\.js)/g)) expect(conPreguntas).not.toContain(principal);
    }
  });

  it('el sitio ya no se llama «Juegos de mesa»', () => {
    for (const archivo of readdirSync(dist, { recursive: true, encoding: 'utf8' })) {
      if (/\.(html|js)$/.test(archivo)) expect(leer(archivo), archivo).not.toMatch(/Juegos de mesa(?! en línea)/);
    }
  });
});
