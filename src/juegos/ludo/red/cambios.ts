// Difundir solo lo que cambió. Las dos vistas que se comparan son del mismo destinatario.
import { MAX_SUCESOS } from '../motor';
import type { Cambio, VistaLudo } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** Null si no hay nada que contar. La hora cambia siempre: solo acompaña a lo demás. */
export function diferencia(antes: VistaLudo, ahora: VistaLudo): Cambio | null {
  const { jugadores, opciones, partida, sucesos, hora, ...sala } = ahora;
  const { jugadores: j, opciones: o, partida: p, sucesos: s, hora: _hora, ...antesSala } = antes;
  const cambio: Cambio = {};
  if (!igual(antesSala, sala)) cambio.sala = sala;
  if (!igual(j, jugadores)) cambio.jugadores = jugadores;
  if (!igual(o, opciones)) cambio.opciones = opciones;
  if (!igual(p, partida)) cambio.partida = partida;
  const ultimo = s.at(-1)?.id ?? 0;
  const nuevos = sucesos.filter((suceso) => suceso.id > ultimo);
  if (nuevos.length) cambio.sucesos = nuevos;
  return Object.keys(cambio).length ? { ...cambio, hora } : null;
}

export function aplicarCambio(vista: VistaLudo, { sala, sucesos, ...cambio }: Cambio): VistaLudo {
  return {
    ...vista,
    ...sala,
    // Llega solo lo que cambió, y `null` es un valor.
    ...cambio,
    sucesos: sucesos ? [...vista.sucesos, ...sucesos].slice(-MAX_SUCESOS) : vista.sucesos,
  };
}
