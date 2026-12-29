// Difundir solo lo que cambió. Las dos vistas que se comparan son del mismo destinatario.
import { MAX_SUCESOS } from '../motor';
import type { Cambio, VistaOcho } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function separar(vista: VistaOcho) {
  // `opciones` no cambia mientras vive la sala.
  const { jugadores, partida, marcador, mano, robada, grite, sucesos, opciones: _opciones, ...sala } = vista;
  return { sala, jugadores, partida, marcador, mano, robada, grite, sucesos };
}

/** Null si no hay nada que contar. */
export function diferencia(antes: VistaOcho, ahora: VistaOcho): Cambio | null {
  const a = separar(antes);
  const b = separar(ahora);
  const cambio: Cambio = {};
  if (!igual(a.sala, b.sala)) cambio.sala = b.sala;
  if (!igual(a.jugadores, b.jugadores)) cambio.jugadores = b.jugadores;
  if (!igual(a.partida, b.partida)) cambio.partida = b.partida;
  if (!igual(a.marcador, b.marcador)) cambio.marcador = b.marcador;
  if (!igual(a.mano, b.mano)) cambio.mano = b.mano;
  if (a.robada !== b.robada) cambio.robada = b.robada;
  if (a.grite !== b.grite) cambio.grite = b.grite;
  const ultimo = a.sucesos.at(-1)?.id ?? 0;
  const sucesos = b.sucesos.filter((s) => s.id > ultimo);
  if (sucesos.length) cambio.sucesos = sucesos;
  return Object.keys(cambio).length ? cambio : null;
}

export function aplicarCambio(vista: VistaOcho, cambio: Cambio): VistaOcho {
  return {
    ...vista,
    ...cambio.sala,
    jugadores: cambio.jugadores ?? vista.jugadores,
    // `null` es un valor: la partida se detuvo, ya no hay mano o ya no hay carta robada.
    partida: cambio.partida === undefined ? vista.partida : cambio.partida,
    marcador: cambio.marcador ?? vista.marcador,
    mano: cambio.mano === undefined ? vista.mano : cambio.mano,
    robada: cambio.robada === undefined ? vista.robada : cambio.robada,
    grite: cambio.grite ?? vista.grite,
    sucesos: cambio.sucesos ? [...vista.sucesos, ...cambio.sucesos].slice(-MAX_SUCESOS) : vista.sucesos,
  };
}
