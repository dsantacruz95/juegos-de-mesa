// Difundir solo lo que cambió: cada byte gasta cuota.
import { MAX_SUCESOS, type Partida } from '../juegos/zas/motor';
import type { Cambio, EstadoPublico } from './mensajes';

const igual = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function separar(estado: EstadoPublico) {
  const { jugadores, partida, sucesos, ...sala } = estado;
  return { sala, jugadores, partida, sucesos };
}

function sinListas(partida: Partida) {
  const { letras: _letras, jugadas: _jugadas, ...resto } = partida;
  return resto;
}

/** Null si no hay nada que contar. */
export function diferencia(antes: EstadoPublico, ahora: EstadoPublico): Cambio | null {
  const a = separar(antes);
  const b = separar(ahora);
  const cambio: Cambio = {};
  if (!igual(a.sala, b.sala)) cambio.sala = b.sala;
  if (!igual(a.jugadores, b.jugadores)) cambio.jugadores = b.jugadores;

  if (!b.partida) {
    if (a.partida) cambio.partida = null;
  } else {
    const base = sinListas(b.partida);
    if (!a.partida || !igual(sinListas(a.partida), base)) cambio.partida = base;
    if (!a.partida || !igual(a.partida.letras, b.partida.letras)) cambio.letras = b.partida.letras;
    const previas = new Map((a.partida?.jugadas ?? []).map((j) => [j.id, j]));
    const nuevas = b.partida.jugadas.filter((j) => !igual(previas.get(j.id), j));
    if (nuevas.length) cambio.jugadas = nuevas;
    const quedan = new Set(b.partida.jugadas.map((j) => j.id));
    if ([...previas.keys()].some((id) => !quedan.has(id))) cambio.idsJugadas = [...quedan];
  }

  const ultimo = a.sucesos.at(-1)?.id ?? 0;
  const sucesos = b.sucesos.filter((s) => s.id > ultimo);
  if (sucesos.length) cambio.sucesos = sucesos;
  return Object.keys(cambio).length ? cambio : null;
}

/** Null si el cambio no encaja con el estado que se tiene: hay que pedirlo entero. */
export function aplicarCambio(estado: EstadoPublico, cambio: Cambio): EstadoPublico | null {
  let { partida } = estado;
  if (cambio.partida === null) {
    partida = null;
  } else if (cambio.partida || cambio.letras || cambio.jugadas || cambio.idsJugadas) {
    const letras = cambio.letras ?? partida?.letras;
    const base = cambio.partida ?? (partida && sinListas(partida));
    if (!letras || !base) return null;
    let jugadas = [...(partida?.jugadas ?? [])];
    for (const jugada of cambio.jugadas ?? []) {
      const i = jugadas.findIndex((j) => j.id === jugada.id);
      if (i < 0) jugadas.push(jugada);
      else jugadas[i] = jugada;
    }
    if (cambio.idsJugadas) jugadas = jugadas.filter((j) => cambio.idsJugadas!.includes(j.id));
    partida = { ...base, letras, jugadas };
  }
  return {
    ...estado,
    ...cambio.sala,
    jugadores: cambio.jugadores ?? estado.jugadores,
    partida,
    sucesos: cambio.sucesos ? [...estado.sucesos, ...cambio.sucesos].slice(-MAX_SUCESOS) : estado.sucesos,
  };
}
