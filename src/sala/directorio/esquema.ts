// Todo anuncio es contenido no confiable, aunque las reglas ya limiten su forma.
import * as v from 'valibot';
import { largo, limpiarTexto } from '../../texto';
import { normalizarCodigo } from '../codigo';
import { UBICACIONES } from '../ubicacion';
import type { AnuncioSala } from './tipos';

export const MAX_ANUNCIOS = 50;
export const CADUCA_MS = 300_000;

const Anuncio = v.strictObject({
  t: v.pipe(v.string(), v.maxLength(60)),
  u: v.picklist(UBICACIONES),
  n: v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(8)),
  e: v.picklist(['esperando', 'jugando']),
  k: v.boolean(),
  ts: v.pipe(v.number(), v.finite()),
});

export function aValor({ titulo, ubicacion, jugadores, fase, conClave }: AnuncioSala) {
  return { t: titulo, u: ubicacion, n: jugadores, e: fase, k: conClave };
}

/** Lo que se puede pintar, con la más reciente primero; lo inválido o sin renovar se descarta. */
export function leerAnuncios(valor: unknown, ahora: number): AnuncioSala[] {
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
      return [{ ts, sala: { codigo, titulo, ubicacion: u, jugadores: n, fase: e, conClave: k } }];
    })
    .sort((a, b) => b.ts - a.ts)
    .map(({ sala }) => sala);
}
