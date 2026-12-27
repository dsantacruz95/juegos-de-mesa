// Reglas del banco de El Impostor que se pueden comprobar solas. Lo de marcas, personas y "se entiende"
// necesita además una lectura humana.
import { describe, expect, it } from 'vitest';
import { CATEGORIAS, IDS, type IdCategoria } from '../src/juegos/impostor/motor/categorias';
import { normalizar } from '../src/juegos/impostor/motor/normalizar';
import { BANCO } from '../src/juegos/impostor/palabras';
import { VETADAS } from './impostor-vetadas';

const MINIMOS: Record<IdCategoria, number> = {
  animales: 180,
  comidas: 200,
  ingredientes: 120,
  casa: 200,
  ropa: 100,
  lugares: 180,
  oficios: 150,
  deportes: 100,
  transporte: 80,
  escuela: 100,
  naturaleza: 130,
  tecnologia: 100,
  herramientas: 90,
  fiestas: 110,
  acciones: 150,
  cuerpo: 90,
  emociones: 80,
  peru: 100,
};

// Pares que la regla de singular y plural confunde y que son palabras distintas.
const EXCEPCIONES: ReadonlyArray<readonly [string, string]> = [
  ['martes', 'marte'], // el día y el planeta
];

const singulares = (palabra: string): string[] => {
  const una = (p: string): string[] => [
    p,
    ...(p.endsWith('ces') ? [`${p.slice(0, -3)}z`] : []),
    ...(p.endsWith('es') ? [p.slice(0, -2)] : []),
    ...(p.endsWith('s') ? [p.slice(0, -1)] : []),
  ];
  return normalizar(palabra)
    .split(' ')
    .map(una)
    .reduce((frases, formas) => frases.flatMap((f) => formas.map((x) => `${f} ${x}`.trim())), ['']);
};

const TODAS = IDS.flatMap((id) => BANCO[id].map((palabra) => ({ id, palabra, clave: normalizar(palabra) })));
const porClave = new Map<string, (typeof TODAS)[number][]>();
for (const entrada of TODAS) porClave.set(entrada.clave, [...(porClave.get(entrada.clave) ?? []), entrada]);

const vetadas = new Set(VETADAS.map(normalizar));
const esExcepcion = (a: string, b: string) =>
  EXCEPCIONES.some(([x, y]) => (normalizar(x) === a && normalizar(y) === b) || (normalizar(x) === b && normalizar(y) === a));

const CON_MAYUSCULA: readonly IdCategoria[] = ['peru', 'lugares'];
// Nombres propios y siglas de otras categorías: la carta muestra la palabra tal cual.
const CON_NOMBRE_PROPIO: readonly string[] = [
  'Júpiter', 'Marte', 'Mercurio', 'Saturno', 'Venus', 'Navidad', 'Halloween', 'Pascua', 'Año Nuevo',
  'huevo de Pascua', 'Reyes Magos', 'dragón de Komodo', 'DJ', 'GPS', 'memoria USB',
];
const MINUSCULAS = /^[a-záéíóúüñ]+(?: [a-záéíóúüñ]+){0,3}$/;
const PROPIOS = /^[A-ZÁÉÍÓÚÑ]?[a-záéíóúüñ]+(?: [A-ZÁÉÍÓÚÑ]?[a-záéíóúüñ]+){0,3}$/;

describe('banco completo', () => {
  it('tiene las 18 categorías y ninguna de más', () => {
    expect(Object.keys(BANCO).sort()).toEqual(Object.keys(CATEGORIAS).sort());
  });

  it('suma 2.000 palabras o más', () => {
    expect(TODAS.length).toBeGreaterThanOrEqual(2000);
  });
});

describe.each(IDS)('%s', (id) => {
  const palabras = BANCO[id];
  const malas = (falla: (palabra: string) => boolean) => palabras.filter(falla).map((p) => `${id}: ${p}`);

  it('llega al mínimo', () => {
    expect(palabras.length, id).toBeGreaterThanOrEqual(MINIMOS[id]);
  });

  it('está bien escrita', () => {
    const forma = CON_MAYUSCULA.includes(id) ? PROPIOS : MINUSCULAS;
    expect(malas((p) => p !== p.normalize('NFC') || !(forma.test(p) || CON_NOMBRE_PROPIO.includes(p)))).toEqual([]);
  });

  it('cabe en la carta', () => {
    expect(malas((p) => p.length < 2 || p.length > 24 || p.split(' ').some((x) => x.length > 16))).toEqual([]);
  });

  it('está en orden alfabético', () => {
    expect(malas((p) => palabras.indexOf(p) > 0 && palabras[palabras.indexOf(p) - 1]!.localeCompare(p, 'es') > 0)).toEqual([]);
  });

  it('no repite ninguna palabra del banco', () => {
    const repetidas = palabras.flatMap((p) => {
      const iguales = porClave.get(normalizar(p))!;
      return iguales.length > 1 ? [`${p} (${iguales.map((e) => e.id).join(', ')})`] : [];
    });
    expect(repetidas).toEqual([]);
  });

  it('no repite en plural', () => {
    const plurales = palabras.flatMap((p) => {
      const clave = normalizar(p);
      return singulares(p)
        .filter((s) => s !== clave && porClave.has(s) && !esExcepcion(clave, s))
        .map((s) => `${p} y ${porClave.get(s)![0]!.palabra} (${porClave.get(s)![0]!.id})`);
    });
    expect(plurales).toEqual([]);
  });

  it.runIf(id === 'oficios' || id === 'animales')('no repite en femenino y masculino', () => {
    const claves = new Set(palabras.map(normalizar));
    expect(malas((p) => normalizar(p).endsWith('o') && claves.has(`${normalizar(p).slice(0, -1)}a`))).toEqual([]);
  });

  it('no tiene palabras vetadas', () => {
    expect(malas((p) => [normalizar(p), ...normalizar(p).split(' ')].some((x) => vetadas.has(x)))).toEqual([]);
  });
});
