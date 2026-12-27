// El tope por mensaje hacia el invitado, contra el estado más grande que el anfitrión puede producir.
import { readFileSync } from 'node:fs';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { CATEGORIAS } from '../src/juegos/zas/categorias';
import { LETRAS, MAX_JUGADORES, MAX_PALABRA, MAX_RECHAZADAS_VISIBLES, MAX_SUCESOS } from '../src/juegos/zas/motor';
import { MAX_HACIA_CLIENTE, MensajeAnfitrion, type MensajeServidor } from '../src/sala/mensajes';

/** `"` y los emojis ocupan dos unidades por carácter visible: el peor caso de un texto ya limpio. */
const largo = (caracteres: number) => '"'.repeat(caracteres);
const id = 'f'.repeat(16);
const instante = 123456789.12345678;
const entero = 999_999_999;
const ids = Array<string>(MAX_JUGADORES).fill(id);
/** Todas las letras usadas, más las rechazadas que siguen a la vista. */
const jugadas = LETRAS.length + MAX_RECHAZADAS_VISIBLES;

const enorme: MensajeServidor = {
  tipo: 'bienvenida',
  jugadorId: id,
  seq: entero,
  estado: {
    codigo: 'ABCDEF',
    titulo: largo(30),
    ubicacion: 'nd',
    conClave: false,
    enLobby: false,
    entradaAbierta: false,
    anfitrionId: id,
    // Una foto de Google por jugador, tan larga como se admite.
    fotos: Object.fromEntries(ids.map((_, i) => [`${i}`.padEnd(16, 'f'), `https://lh3.googleusercontent.com/a/${'x'.repeat(264)}`])),
    quietoEn: instante,
    jugadores: ids.map(() => ({ id, apodo: largo(16), puntos: entero, conectado: false })),
    partida: {
      fase: 'finPartida',
      ronda: entero,
      categoria: largo(Math.max(...CATEGORIAS.map((c) => c.length))),
      orden: ids,
      vivos: ids,
      cursor: id,
      turno: { id: entero, jugadorId: id, tipo: 'reintento', presupuestoMs: instante, limite: instante, rechazos: 2 },
      // Holgado: un turno interrumpido por cada jugada.
      pendientes: Array.from({ length: jugadas }, () => ({
        id: entero, jugadorId: id, tipo: 'reintento' as const, presupuestoMs: instante, limite: instante, rechazos: 2,
      })),
      limiteFase: instante,
      votacion: { id: entero, jugadaId: entero, limite: instante, votaron: ids },
      pausaDesde: instante,
      ganadorId: id,
      letras: Object.fromEntries(LETRAS.map((l) => [l, entero])) as Record<(typeof LETRAS)[number], number>,
      jugadas: Array.from({ length: jugadas }, () => ({
        id: entero, autorId: id, palabra: largo(MAX_PALABRA), letra: 'A' as const,
        restanteMs: instante, rechazos: 2, ventanaHasta: instante, estado: 'rechazada' as const,
      })),
    },
    sucesos: Array.from({ length: MAX_SUCESOS }, () => ({
      id: entero, tipo: 'voto' as const, jugadaId: entero, vale: false, votos: ids.map((jugadorId) => ({ jugadorId, vale: false })),
    })),
  },
};

describe('tope de tamaño hacia el invitado', () => {
  it('el estado más grande cabe con holgura y no sobra más del doble', () => {
    const tamano = JSON.stringify(enorme).length;
    console.log('estado más grande:', tamano, 'caracteres; tope:', MAX_HACIA_CLIENTE);
    expect(v.safeParse(MensajeAnfitrion, enorme).success).toBe(true);
    expect(MAX_HACIA_CLIENTE).toBeGreaterThanOrEqual(tamano * 1.25);
    expect(MAX_HACIA_CLIENTE).toBeLessThan(tamano * 2);
  });

  it('las reglas admiten exactamente el mismo tope', () => {
    const reglas = JSON.parse(readFileSync('database.rules.json', 'utf8')).rules;
    const validacion = reglas.haciaInvitado.$codigo.$uid.$enlace.m.$ranura.t['.validate'];
    expect(validacion).toContain(`length <= ${MAX_HACIA_CLIENTE}`);
  });
});
