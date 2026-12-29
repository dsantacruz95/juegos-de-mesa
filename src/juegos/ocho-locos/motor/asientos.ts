// Quién se sienta dónde y con quién. Lo usan el motor y las pantallas.

/** Las parejas que se forman con ese orden: el primero con el segundo, el tercero con el cuarto… */
export const parejasDe = (ids: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(ids.length / 2) }, (_, i) => ids.slice(i * 2, i * 2 + 2));

/** El orden de los asientos. En parejas, primero uno de cada una y luego los otros: quedan enfrentados. */
export const asientosDe = (ids: readonly string[], enParejas: boolean): string[] =>
  enParejas ? [0, 1].flatMap((lado) => parejasDe(ids).map((pareja) => pareja[lado]!)) : [...ids];

export const companeroDe = (puestos: readonly string[], id: string): string =>
  puestos[(puestos.indexOf(id) + puestos.length / 2) % puestos.length]!;

export const siguiente = (puestos: readonly string[], id: string, sentido: 1 | -1, pasos = 1): string =>
  puestos[(((puestos.indexOf(id) + sentido * pasos) % puestos.length) + puestos.length) % puestos.length]!;
