// Reglas puras de El Impostor. Sin React ni DOM: el azar y la hora llegan de fuera.
import { largo, limpiarTexto } from '../../../texto';
import { CATEGORIAS, IDS, type Banco, type IdCategoria } from './categorias';
import { normalizar } from './normalizar';

export const MIN_JUGADORES = 3;
export const MAX_JUGADORES = 20;
export const MAX_NOMBRE = 16;
/** Minutos para debatir; 0 es sin reloj. */
export const DEBATES = [0, 1, 3, 5] as const;
export type Debate = (typeof DEBATES)[number];

export interface Ajustes {
  /** En el orden del reparto. */
  nombres: string[];
  impostores: number;
  categorias: IdCategoria[];
  pista: boolean;
  debate: Debate;
  /** "Ver sin mantener presionado". */
  sinMantener: boolean;
}

export type Fase = 'reparto' | 'listos' | 'debate' | 'revelada';

export interface Ronda {
  nombres: string[];
  /** Puestos en `nombres`, de menor a mayor. */
  impostores: number[];
  categoria: IdCategoria;
  palabra: string;
  pista: boolean;
  /** Quién da la primera pista. */
  empieza: number;
  fase: Fase;
  /** A quién le toca ver su carta. */
  turno: number;
  /** Ya la vio y falta entregar el celular: su carta no se vuelve a abrir sola. */
  vista?: boolean;
  debate: Debate;
  /** Fin del reloj (`Date.now()`), o null si no corre. */
  fin: number | null;
}

/** Lo único que recibe la carta. No dice quién es el impostor: sonido, escena y tiempos no pueden saberlo. */
export interface Secreto {
  rotulo: string;
  palabra: string;
  detalle: string;
}

export const AJUSTES: Ajustes = { nombres: [], impostores: 1, categorias: [...IDS], pista: false, debate: 0, sinMantener: false };

export const topeImpostores = (jugadores: number): number => (jugadores >= 7 ? 3 : jugadores >= 5 ? 2 : 1);

/** Deja los impostores dentro del tope al cambiar la lista (CI4). */
export function conNombres(a: Ajustes, nombres: string[]): Ajustes {
  return { ...a, nombres, impostores: Math.min(a.impostores, topeImpostores(nombres.length)) };
}

const clave = (nombre: string) => normalizar(limpiarTexto(nombre)).replaceAll(' ', '');

/** Qué corregir en un nombre, o null si vale. `propio` es su lugar cuando se está editando. */
export function errorDeNombre(nombre: string, nombres: readonly string[], propio = -1): string | null {
  const limpio = limpiarTexto(nombre);
  if (!limpio) return 'Escribe un nombre.';
  if (largo(limpio) > MAX_NOMBRE) return `Hasta ${MAX_NOMBRE} letras.`;
  const igual = nombres.findIndex((otro, i) => i !== propio && clave(otro) === clave(limpio));
  if (igual >= 0) return `Ya está ${nombres[igual]}. Agrega algo para distinguirlos.`;
  if (propio < 0 && nombres.length >= MAX_JUGADORES) return `Son ${MAX_JUGADORES} jugadores como máximo.`;
  return null;
}

export function crearRonda(
  a: Ajustes,
  banco: Banco,
  usadas: readonly string[],
  azar: () => number,
): { ronda: Ronda; usadas: string[] } {
  const total = a.nombres.length;
  if (total < MIN_JUGADORES || total > MAX_JUGADORES) throw new Error('De 3 a 20 jugadores');
  const uno = (n: number) => Math.floor(azar() * n);

  const todas = a.categorias.flatMap((categoria) => banco[categoria].map((palabra) => ({ categoria, palabra })));
  if (todas.length === 0) throw new Error('Faltan palabras');
  const vistas = new Set(usadas);
  let libres = todas.filter((p) => !vistas.has(p.palabra));
  if (libres.length === 0) {
    // Se agotaron: vuelven todas las de estas categorías menos la última que salió.
    const ultima = usadas.at(-1);
    for (const { palabra } of todas) vistas.delete(palabra);
    libres = todas.length > 1 ? todas.filter((p) => p.palabra !== ultima) : todas;
  }
  const elegida = libres[uno(libres.length)]!;

  const puestos = a.nombres.map((_, i) => i);
  const impostores: number[] = [];
  const cuantos = Math.min(Math.max(1, a.impostores), topeImpostores(total));
  while (impostores.length < cuantos) impostores.push(puestos.splice(uno(puestos.length), 1)[0]!);

  return {
    ronda: {
      nombres: [...a.nombres],
      impostores: impostores.sort((x, y) => x - y),
      ...elegida,
      pista: a.pista,
      empieza: uno(total),
      fase: 'reparto',
      turno: 0,
      debate: a.debate,
      fin: null,
    },
    usadas: [...vistas, elegida.palabra],
  };
}

export function secretoDe(r: Ronda, jugador: number): Secreto {
  // La última línea es igual para todos: con la pista puesta, también el inocente ve la categoría.
  const detalle = r.pista ? CATEGORIAS[r.categoria] : 'Que no se te note';
  return r.impostores.includes(jugador)
    ? { rotulo: 'Eres el', palabra: 'impostor', detalle }
    : { rotulo: 'Tu palabra es', palabra: r.palabra, detalle };
}

export function pasar(r: Ronda): Ronda {
  if (r.fase !== 'reparto') return r;
  return r.turno + 1 < r.nombres.length ? { ...r, turno: r.turno + 1, vista: false } : { ...r, fase: 'listos', vista: false };
}

export const debatir = (r: Ronda, ahora: number): Ronda =>
  r.fase === 'listos' ? { ...r, fase: 'debate', fin: r.debate ? ahora + r.debate * 60_000 : null } : r;

export const revelar = (r: Ronda): Ronda => (r.fase === 'debate' ? { ...r, fase: 'revelada', fin: null } : r);
