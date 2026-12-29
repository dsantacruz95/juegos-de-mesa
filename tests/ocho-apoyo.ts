// Arma situaciones de Ocho locos con cartas elegidas, sin jugar partidas enteras.
import assert from 'node:assert/strict';
import { expect } from 'vitest';
import {
  aplicar,
  avanzar,
  cartaDe,
  COLORES,
  crearEstado,
  destapar,
  jugables,
  OPCIONES_POR_DEFECTO,
  TOTAL_CARTAS,
  type AccionOcho,
  type CartaId,
  type Color,
  type EstadoOcho,
  type Oculta,
  type Opciones,
  type Resultado,
} from '../src/juegos/ocho-locos/motor';
import { crearAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/juegos/ocho-locos/red/anfitrion';
import { Cliente, type OpcionesCliente } from '../src/juegos/ocho-locos/red/cliente';
import type { VistaOcho } from '../src/juegos/ocho-locos/red/mensajes';
import type { RedMemoria, TransporteMemoria } from '../src/sala/transporte/memoria';

/**
 * Nombres cortos: color (f fucsia, c cian, l lima, a ámbar) y número, `+2`, `s` salta o `v` vuelta.
 * Los 8 locos son `loco` y `loco4`. Cada aparición toma una carta distinta.
 */
const LETRA: Record<Color, string> = { fucsia: 'f', cian: 'c', lima: 'l', ambar: 'a' };
const SIGNO = { mas2: '+2', salta: 's', vuelta: 'v' } as const;

export function nombreDe(id: number): string {
  const carta = cartaDe(id as CartaId);
  if (!('color' in carta)) return carta.tipo;
  return LETRA[carta.color] + (carta.tipo === 'numero' ? carta.valor : SIGNO[carta.tipo]);
}

export const todas = () => Array.from({ length: TOTAL_CARTAS }, (_, i) => i);

export interface Montaje {
  /** En orden de turno. */
  jugadores?: string[];
  manos?: Record<string, string[]>;
  /** La de arriba del descarte. */
  arriba?: string;
  /** Debajo de ella. */
  debajo?: string[];
  /** La primera es la próxima que se roba. */
  mazo?: string[];
  /** Quien recibe las cartas sobrantes en la mano (mazo y descarte exactos). Sin esto van al fondo del mazo. */
  sobrantes?: string;
  turno?: string;
  color?: Color;
  castigo?: number;
  opciones?: Partial<Opciones>;
}

export function montar(m: Montaje = {}): EstadoOcho {
  const ids = m.jugadores ?? ['A', 'B', 'C'];
  const libres = todas();
  const tomar = (nombre: string) => {
    const i = libres.findIndex((id) => nombreDe(id) === nombre);
    if (i < 0) throw new Error(`No quedan cartas ${nombre}`);
    return libres.splice(i, 1)[0]!;
  };
  const arriba = tomar(m.arriba ?? 'f5') as CartaId;
  // Sin indicarlas, cada quien tiene dos que no estorban.
  const sueltas = (i: number) => [`c${[1, 2, 3, 4, 6, 7, 9, 0][i]}`, `l${[2, 3, 4, 6, 7, 9, 0, 1][i]}`];
  const manos = Object.fromEntries(ids.map((id, i) => [id, (m.manos?.[id] ?? sueltas(i)).map((n) => tomar(n) as Oculta)]));
  const debajo = (m.debajo ?? []).map((n) => tomar(n) as CartaId);
  const mazo = (m.mazo ?? []).map((n) => tomar(n) as Oculta).reverse();
  if (m.sobrantes) manos[m.sobrantes]!.push(...(libres as Oculta[]));
  else mazo.unshift(...(libres as Oculta[]));
  const opciones = { ...OPCIONES_POR_DEFECTO, segundos: null, ...m.opciones };
  const e = crearEstado(opciones);
  e.jugadores = ids.map((id) => ({ id, apodo: `Apodo ${id}`, conectado: true }));
  e.partida = {
    fase: 'turno',
    puestos: ids,
    turno: {
      id: 1,
      jugadorId: m.turno ?? ids[0]!,
      limite: opciones.segundos === null ? null : opciones.segundos * 1000,
      robo: false,
    },
    sentido: 1,
    color: m.color ?? (COLORES.find((c) => LETRA[c] === nombreDe(arriba)[0]) ?? 'fucsia'),
    castigo: m.castigo ?? 0,
    ventanas: [],
    ganadores: [],
  };
  Object.assign(e.privado, { manos, mazo, descarte: [...debajo, arriba], siguienteId: 2 });
  comprobarCartas(e);
  return e;
}

export function comprobarCartas(e: EstadoOcho): void {
  const { mazo, descarte, manos } = e.privado;
  const juntas: number[] = [...mazo, ...descarte, ...Object.values(manos).flat()];
  // `assert` y no `expect`: las aleatorias lo llaman cientos de miles de veces.
  assert.equal(juntas.length, TOTAL_CARTAS);
  assert.equal(new Set(juntas).size, TOTAL_CARTAS);
}

export const contexto = (ahora = 0, azar: () => number = () => 0) => ({ ahora, azar });

export const manoDe = (e: EstadoOcho, id: string) => e.privado.manos[id]!.map(nombreDe);
export const turnoDe = (e: EstadoOcho) => e.partida!.turno!.jugadorId;
export const ventanaDe = (e: EstadoOcho, id: string) => e.partida!.ventanas.find((w) => w.jugadorId === id);

/** Número de la carta `nombre` en la mano. */
export function enMano(e: EstadoOcho, id: string, nombre: string): CartaId {
  const carta = e.privado.manos[id]!.find((c) => nombreDe(c) === nombre);
  if (carta === undefined) throw new Error(`${id} no tiene ${nombre}`);
  return destapar(carta);
}

type SinTurno = AccionOcho extends infer A ? (A extends { turnoId: number } ? Omit<A, 'turnoId'> : A) : never;

/** `turnoId` es el del turno en curso, salvo que venga en la acción. */
export function actuar(
  e: EstadoOcho,
  jugadorId: string,
  accion: SinTurno & { turnoId?: number },
  ahora = 0,
): Resultado {
  return aplicar(e, { turnoId: e.partida?.turno?.id ?? 0, ...accion, jugadorId } as never, contexto(ahora));
}

/** Como `actuar`, pero exige que se acepte y que las cartas sigan siendo 104. */
export function hacer(e: EstadoOcho, jugadorId: string, accion: SinTurno, ahora = 0): EstadoOcho {
  const r = actuar(e, jugadorId, accion, ahora);
  expect(r.negado).toBeNull();
  if (r.estado.partida) comprobarCartas(r.estado);
  return r.estado;
}

/** Juega la carta `nombre` de la mano de quien tiene el turno. */
export function jugar(
  e: EstadoOcho,
  nombre: string,
  extra: { color?: Color; ultima?: true } = {},
  ahora = 0,
): EstadoOcho {
  const id = turnoDe(e);
  return hacer(e, id, { tipo: 'jugar', carta: enMano(e, id, nombre), ...extra }, ahora);
}

export const pasarTiempo = (e: EstadoOcho, ahora: number, sinRed = false) =>
  avanzar(e, { ...contexto(ahora), sinRed });

/** Como lo hace la sala, de a poco: un salto grande sería un equipo dormido y correría los plazos. */
export function correrHasta(e: EstadoOcho, ahora: number): EstadoOcho {
  for (let t = e.privado.revisado ?? 0; t < ahora; ) e = pasarTiempo(e, (t = Math.min(ahora, t + 1_000)));
  return e;
}

/** Azar repetible (mulberry32). */
export function semilla(s: number): () => number {
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// --- Salas en memoria, con reloj simulado ---

export async function abrir(red: RedMemoria, extra: Partial<OpcionesAnfitrion> = {}): Promise<Anfitrion> {
  return crearAnfitrion({
    transport: red.transporte(),
    apodo: null,
    titulo: 'Ocho locos',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(5),
    ...extra,
  });
}

export type Invitado = Cliente & { equipo: TransporteMemoria };

export function invitar(
  red: RedMemoria,
  codigo: string,
  apodo: string,
  extra: Partial<OpcionesCliente> = {},
  equipo = red.transporte(),
): Invitado {
  return Object.assign(new Cliente({ transport: equipo, codigo, apodo, ahora: Date.now, ...extra }), { equipo });
}

/** El estado del motor que tiene el anfitrión; en las pruebas también se puede reemplazar. */
export const motorDe = (a: Anfitrion): EstadoOcho => (a as unknown as { motor: EstadoOcho }).motor;

/** Lo que el anfitrión mandaría ahora a ese destinatario. */
export const vistaDe = (a: Anfitrion, para: string | null): VistaOcho =>
  (a as unknown as { vistaDe(p: string | null): VistaOcho }).vistaDe(para);

/** Juega como lo haría la pantalla: solo con su vista. Null si no le toca o su última carta espera. */
export function elegirJugada(vista: VistaOcho, yo: string, azar: () => number) {
  const p = vista.partida;
  const turno = p?.turno;
  if (!vista.mano || !turno || turno.jugadorId !== yo) return null;
  const espera = p.ventanas.some((w) => w.jugadorId === yo);
  const valen = espera
    ? []
    : jugables(vista.mano, { arriba: p.descarte.arriba.at(-1)!, color: p.color, castigo: p.castigo }, vista.robada);
  // Con «hasta que salga», robar teniendo una que sirve se niega: hay que jugarla.
  const obligado = vista.opciones.hastaQueSalga && p.castigo === 0 && !turno.robo;
  if (valen.length && (obligado || azar() < 0.9)) {
    const carta = valen[Math.floor(azar() * valen.length)]!;
    const { tipo } = cartaDe(carta);
    const loca = tipo === 'loco' || tipo === 'loco4';
    return {
      tipo: 'jugar' as const,
      turnoId: turno.id,
      carta,
      ...(loca && { color: COLORES[Math.floor(azar() * 4)]! }),
      ...(azar() < 0.5 && { ultima: true as const }),
    };
  }
  if (turno.robo) return { tipo: 'pasar' as const, turnoId: turno.id };
  return { tipo: 'robar' as const, turnoId: turno.id };
}
