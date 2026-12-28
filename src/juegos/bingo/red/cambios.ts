// Difundir solo lo que cambió. Las dos vistas que se comparan son del mismo destinatario.
import { MAX_SUCESOS } from '../motor';
import type { Cambio, VistaBingo } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Null si no hay nada que contar. */
export function diferencia(antes: VistaBingo, ahora: VistaBingo): Cambio | null {
  const { objetivo, jugadores, partida, mia, sucesos, ...sala } = ahora;
  const { objetivo: o, jugadores: j, partida: p, mia: m, sucesos: s, ...antesSala } = antes;
  const cambio: Cambio = {};
  if (!igual(antesSala, sala)) cambio.sala = sala;
  if (!igual(o, objetivo)) cambio.objetivo = objetivo;
  if (!igual(j, jugadores)) cambio.jugadores = jugadores;
  if (!igual(p, partida)) cambio.partida = partida;
  if (!igual(m, mia)) cambio.mia = mia;
  const ultimo = s.at(-1)?.id ?? 0;
  const nuevos = sucesos.filter((suceso) => suceso.id > ultimo);
  if (nuevos.length) cambio.sucesos = nuevos;
  return Object.keys(cambio).length ? cambio : null;
}

export function aplicarCambio(vista: VistaBingo, { sala, sucesos, ...cambio }: Cambio): VistaBingo {
  return {
    ...vista,
    ...sala,
    // Llega solo lo que cambió, y `null` es un valor.
    ...cambio,
    sucesos: sucesos ? [...vista.sucesos, ...sucesos].slice(-MAX_SUCESOS) : vista.sucesos,
  };
}
