// Arma situaciones de BICHOS con las cartas de la sala, sin jugar partidas enteras.
import assert from 'node:assert/strict';
import { expect } from 'vitest';
import {
  aplicar,
  cartaDe,
  cartasDe,
  crearEstado,
  type AccionBichos,
  jugadasValidas,
  type CartaId,
  type EstadoBichos,
  type Objetivo,
  type Oculta,
  type Pila,
  type Resultado,
  type Segundos,
} from '../src/juegos/bichos/motor';
import { crearAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/juegos/bichos/red/anfitrion';
import { Cliente, type OpcionesCliente } from '../src/juegos/bichos/red/cliente';
import type { VistaBichos } from '../src/juegos/bichos/red/mensajes';
import type { RedMemoria, TransporteMemoria } from '../src/sala/transporte/memoria';

/**
 * Nombres cortos: tipo (O órgano, B bicho, M medicina) y color (r, v, a, y amarillo, m multicolor);
 * los tratamientos van por su nombre. Cada aparición toma una carta distinta.
 */
const COLOR = { r: 'rojo', v: 'verde', a: 'azul', y: 'amarillo', m: 'multi', g: 'gris' } as const;
const TIPO = { O: 'organo', B: 'bicho', M: 'medicina' } as const;

export function nombreDe(id: number): string {
  const carta = cartaDe(id);
  if (carta.tipo === 'tratamiento') return carta.cual;
  const letra = (tabla: Record<string, string>, valor: string) =>
    Object.keys(tabla).find((k) => tabla[k] === valor)!;
  // Los mutantes y las megamedicinas llevan un «+».
  return letra(TIPO, carta.tipo) + letra(COLOR, carta.color) + ('fuerte' in carta ? '+' : '');
}

export interface Montaje {
  /** En orden de turno. */
  jugadores?: string[];
  cuerpos?: Record<string, string[][]>;
  manos?: Record<string, string[]>;
  /** La primera es la próxima que se roba. */
  mazo?: string[];
  /** La última queda arriba. */
  descarte?: string[];
  /** Quien recibe las cartas sobrantes en la mano (mazo y descarte exactos). Sin esto van al fondo del mazo. */
  sobrantes?: string;
  turno?: string;
  segundos?: Segundos;
  /** Por defecto sin Viti: las 68 de siempre. */
  viti?: boolean;
  /** Con las cartas 69 a 101, y la ventana de la Burbuja. */
  expansion?: boolean;
  /** Quién jugó a Viti. */
  tregua?: string;
}

export function montar(m: Montaje): EstadoBichos {
  const ids = m.jugadores ?? ['A', 'B', 'C'];
  const mazoCon = { expansion: m.expansion ?? false, viti: m.viti ?? false };
  const libres = cartasDe(mazoCon);
  const tomar = (nombre: string) => {
    const i = libres.findIndex((id) => nombreDe(id) === nombre);
    if (i < 0) throw new Error(`No quedan cartas ${nombre}`);
    return libres.splice(i, 1)[0]!;
  };
  const puestos = ids.map((id) => ({
    id,
    cuerpo: (m.cuerpos?.[id] ?? []).map((pila) => pila.map((n) => tomar(n) as CartaId)),
  }));
  const manos = Object.fromEntries(ids.map((id) => [id, (m.manos?.[id] ?? []).map((n) => tomar(n) as Oculta)]));
  const mazo = (m.mazo ?? []).map((n) => tomar(n) as Oculta).reverse();
  const descarte = (m.descarte ?? []).map((n) => tomar(n) as Oculta);
  if (m.sobrantes) manos[m.sobrantes]!.push(...(libres as Oculta[]));
  else mazo.unshift(...(libres as Oculta[]));
  const segundos = m.segundos === undefined ? 60 : m.segundos;
  const e = crearEstado(segundos, mazoCon);
  e.jugadores = ids.map((id) => ({ id, apodo: `Apodo ${id}`, conectado: true }));
  e.partida = {
    fase: 'turno',
    puestos,
    turno: { id: 1, jugadorId: m.turno ?? ids[0]!, limite: segundos === null ? null : segundos * 1000 },
    ganadores: [],
    tregua: m.tregua ?? null,
    aire: null,
    paso: null,
    saltados: [],
    fuera: [],
  };
  e.privado = { manos, mazo, descarte, siguienteId: 2, revisado: null };
  comprobarCartas(e);
  return e;
}

export function comprobarCartas(e: EstadoBichos): void {
  const todas: number[] = [
    ...e.privado.mazo,
    ...e.privado.descarte,
    ...Object.values(e.privado.manos).flat(),
    ...e.partida!.puestos.flatMap((p) => p.cuerpo.flat()),
    ...e.partida!.fuera,
    ...(e.partida!.aire ? [e.partida!.aire.carta] : []),
    ...(e.partida!.paso?.tipo === 'redirige' ? [e.partida!.paso.carta] : []),
  ];
  // `assert` y no `expect`: las aleatorias lo llaman cientos de miles de veces.
  const deLaSala = cartasDe(e.mazoCon);
  assert.equal(todas.length, deLaSala.length);
  assert.deepEqual(todas.sort((a, b) => a - b), deLaSala);
}

export const contexto = (ahora = 0, azar: () => number = () => 0) => ({ ahora, azar });

export const manoDe = (e: EstadoBichos, id: string) => e.privado.manos[id]!.map(nombreDe);
export const cuerpoDe = (e: EstadoBichos, id: string) =>
  e.partida!.puestos.find((p) => p.id === id)!.cuerpo.map((pila: Pila) => pila.map(nombreDe));
export const descarteDe = (e: EstadoBichos) => e.privado.descarte.map(nombreDe);

/** Número de la carta `nombre` en la mano. */
export function enMano(e: EstadoBichos, id: string, nombre: string): CartaId {
  const carta = e.privado.manos[id]!.find((c) => nombreDe(c) === nombre);
  if (carta === undefined) throw new Error(`${id} no tiene ${nombre}`);
  return carta as number as CartaId;
}

/** Número del órgano `nombre` en el cuerpo. */
export function organoDe(e: EstadoBichos, id: string, nombre: string): CartaId {
  const pila = e.partida!.puestos.find((p) => p.id === id)!.cuerpo.find((p) => nombreDe(p[0]!) === nombre);
  if (!pila) throw new Error(`${id} no tiene ${nombre}`);
  return pila[0]!;
}

export function actuar(
  e: EstadoBichos,
  jugadorId: string,
  accion: { tipo: 'jugar'; carta: CartaId; objetivo?: Objetivo } | { tipo: 'descartar'; cartas: CartaId[] },
): Resultado {
  const turnoId = e.partida?.turno?.id ?? 0;
  return aplicar(e, { ...accion, turnoId, jugadorId } as AccionBichos & { jugadorId: string }, contexto());
}

/** Juega la carta `nombre` de la mano de quien tiene el turno y exige que se acepte. */
export function jugar(e: EstadoBichos, nombre: string, objetivo?: Objetivo): EstadoBichos {
  const id = e.partida!.turno!.jugadorId;
  const r = actuar(e, id, { tipo: 'jugar', carta: enMano(e, id, nombre), objetivo });
  expect(r.negado).toBeNull();
  if (r.estado.partida) comprobarCartas(r.estado);
  return r.estado;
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
    segundos: null,
    apodo: null,
    titulo: 'Bichos',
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
export const motorDe = (a: Anfitrion): EstadoBichos => (a as unknown as { motor: EstadoBichos }).motor;

/** Lo que el anfitrión mandaría ahora a ese destinatario. */
export const vistaDe = (a: Anfitrion, para: string | null): VistaBichos =>
  (a as unknown as { vistaDe(p: string | null): VistaBichos }).vistaDe(para);

/** Juega como lo haría la pantalla: solo con su vista. Null si no le toca. */
export function elegirJugada(vista: VistaBichos, yo: string, azar: () => number) {
  const turno = vista.partida?.turno;
  // Con una carta en el aire solo se espera.
  if (!vista.mano || !turno || turno.jugadorId !== yo || vista.partida!.aire) return null;
  const { paso } = vista.partida!;
  // Frenada, la carta ya no está en la mano.
  const cartas = paso?.tipo === 'redirige' ? [paso.carta] : vista.mano;
  const jugables = cartas.flatMap((carta): { carta: CartaId; objetivo?: Objetivo }[] => {
    const o = jugadasValidas(vista.partida!.puestos, yo, carta, vista.partida!);
    const uno = <T>(lista: T[]) => lista[Math.floor(azar() * lista.length)]!;
    switch (o.tipo) {
      case 'ninguna':
        return [];
      case 'directa':
        return [{ carta }];
      case 'organo':
        return [{ carta, objetivo: { organo: uno(o.organos) } }];
      case 'pareja':
        return [{ carta, objetivo: { organos: uno(o.parejas) } }];
      case 'jugador':
        return [{ carta, objetivo: { jugador: uno(o.jugadores) } }];
      case 'reparto':
        return [{ carta, objetivo: { reparto: [...o.propuesto] } }];
    }
  });
  if (jugables.length && (paso?.tipo === 'redirige' || azar() < 0.85)) {
    return { tipo: 'jugar' as const, turnoId: turno.id, ...jugables[Math.floor(azar() * jugables.length)]! };
  }
  if (paso) return { tipo: 'terminar' as const, turnoId: turno.id };
  const cuantas = 1 + Math.floor(azar() * vista.mano.length);
  return { tipo: 'descartar' as const, turnoId: turno.id, cartas: vista.mano.slice(0, cuantas) };
}

export type Jugada = NonNullable<ReturnType<typeof elegirJugada>>;

export function enviarJugada(quien: Anfitrion | Cliente, j: Jugada): void {
  if (j.tipo === 'jugar') quien.jugar(j.turnoId, j.carta, j.objetivo);
  else if (j.tipo === 'terminar') quien.terminarPaso(j.turnoId);
  else quien.descartar(j.turnoId, j.cartas);
}
