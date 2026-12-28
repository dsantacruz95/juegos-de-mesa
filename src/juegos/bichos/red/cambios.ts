// Difundir solo lo que cambió. Las dos vistas que se comparan son del mismo destinatario.
import { MAX_SUCESOS } from '../motor';
import type { Cambio, VistaBichos } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function separar(vista: VistaBichos) {
  // `segundos` y `mazoCon` no cambian mientras vive la sala.
  const { jugadores, partida, mano, sucesos, segundos: _segundos, mazoCon: _mazoCon, ...sala } = vista;
  return { sala, jugadores, partida, mano, sucesos };
}

/** Null si no hay nada que contar. */
export function diferencia(antes: VistaBichos, ahora: VistaBichos): Cambio | null {
  const a = separar(antes);
  const b = separar(ahora);
  const cambio: Cambio = {};
  if (!igual(a.sala, b.sala)) cambio.sala = b.sala;
  if (!igual(a.jugadores, b.jugadores)) cambio.jugadores = b.jugadores;
  if (!igual(a.partida, b.partida)) cambio.partida = b.partida;
  if (!igual(a.mano, b.mano)) cambio.mano = b.mano;
  const ultimo = a.sucesos.at(-1)?.id ?? 0;
  const sucesos = b.sucesos.filter((s) => s.id > ultimo);
  if (sucesos.length) cambio.sucesos = sucesos;
  return Object.keys(cambio).length ? cambio : null;
}

export function aplicarCambio(vista: VistaBichos, cambio: Cambio): VistaBichos {
  return {
    ...vista,
    ...cambio.sala,
    jugadores: cambio.jugadores ?? vista.jugadores,
    // `null` es un valor: la partida se detuvo o ya no hay mano.
    partida: cambio.partida === undefined ? vista.partida : cambio.partida,
    mano: cambio.mano === undefined ? vista.mano : cambio.mano,
    sucesos: cambio.sucesos ? [...vista.sucesos, ...cambio.sucesos].slice(-MAX_SUCESOS) : vista.sucesos,
  };
}
