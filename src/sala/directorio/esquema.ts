// Todo anuncio es contenido no confiable, aunque las reglas ya limiten su forma.
import * as v from 'valibot';
import { largo, limpiarTexto } from '../../texto';
import { normalizarCodigo } from '../codigo';
import { UBICACIONES } from '../ubicacion';
import type { AnuncioSala } from './tipos';

export const MAX_ANUNCIOS = 50;
export const CADUCA_MS = 300_000;

const comun = {
  t: v.pipe(v.string(), v.maxLength(60)),
  u: v.picklist(UBICACIONES),
  e: v.picklist(['esperando', 'jugando']),
  k: v.boolean(),
  ts: v.pipe(v.number(), v.finite()),
};
const sentados = (minimo: number, maximo: number) =>
  v.pipe(v.number(), v.integer(), v.minValue(minimo), v.maxValue(maximo));

const Anuncio = v.union([
  v.strictObject({ ...comun, n: sentados(1, 8) }),
  // Un tablero recién creado todavía no tiene a nadie sentado.
  // `bichosx` es BICHOS con la expansión; las páginas que no lo conocen no lo listan.
  v.strictObject({ ...comun, n: sentados(0, 6), j: v.picklist(['bichos', 'bichosx']) }),
  v.strictObject({ ...comun, n: sentados(0, 20), j: v.literal('bingo') }),
  v.strictObject({ ...comun, n: sentados(0, 8), j: v.literal('ocholocos') }),
  v.strictObject({ ...comun, n: sentados(0, 4), j: v.literal('ludo') }),
  v.strictObject({ ...comun, n: sentados(0, 20), j: v.literal('trivia') }),
]);

export function aValor({ titulo, ubicacion, jugadores, fase, conClave, juego, expansion }: AnuncioSala) {
  const j = expansion ? 'bichosx' : juego;
  return { t: titulo, u: ubicacion, n: jugadores, e: fase, k: conClave, ...(j && { j }) };
}

/** De `salas`, si está sin quien la dirija o si terminó. */
export type EstadoDeSala = 'activa' | 'pausa' | 'cerrada';

/** Lo que se puede pintar, con la más reciente primero; lo inválido, sin renovar o cerrado se descarta. */
export function leerAnuncios(
  valor: unknown,
  ahora: number,
  estadoDe: (codigo: string) => EstadoDeSala = () => 'activa',
): AnuncioSala[] {
  if (typeof valor !== 'object' || valor === null) return [];
  return Object.entries(valor)
    .slice(-MAX_ANUNCIOS)
    .flatMap(([clave, dato]) => {
      const leido = v.safeParse(Anuncio, dato);
      const codigo = normalizarCodigo(clave);
      if (!leido.success || codigo !== clave) return [];
      const { t, u, n, e, k, ts } = leido.output;
      const titulo = limpiarTexto(t);
      if (!titulo || largo(titulo) > 30 || ahora - ts > CADUCA_MS) return [];
      const estado = estadoDe(codigo);
      if (estado === 'cerrada') return [];
      const j = 'j' in leido.output ? leido.output.j : undefined;
      // Para el resto de la página las dos versiones son el mismo juego.
      const juego = j === 'bichosx' ? ('bichos' as const) : j;
      const extra = { ...(juego && { juego }), ...(j === 'bichosx' && { expansion: true as const }), ...(estado === 'pausa' && { enPausa: true as const }) };
      return [{ ts, sala: { codigo, titulo, ubicacion: u, jugadores: n, fase: e, conClave: k, ...extra } }];
    })
    .sort((a, b) => b.ts - a.ts)
    .map(({ sala }) => sala);
}
