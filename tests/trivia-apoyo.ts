import { expect, vi } from 'vitest';
import {
  aplicar,
  avanzar,
  competidorDe,
  conectadosDe,
  crearEstado,
  DE_SIEMPRE,
  GIRO_MS,
  MAX_FOCOS,
  MAX_SUCESOS,
  RESULTADO_MS,
  RULETA,
  type Accion,
  type AccionTrivia,
  type Banco,
  type Casilla,
  type Competidor,
  type EstadoTrivia,
  type Opciones,
} from '../src/juegos/trivia/motor';
import { MATERIAS, type Pregunta } from '../src/juegos/trivia/preguntas/tipos';
import { crearAnfitrion, type Anfitrion, type OpcionesAnfitrion } from '../src/juegos/trivia/red/anfitrion';
import { Cliente } from '../src/juegos/trivia/red/cliente';
import type { VistaTrivia } from '../src/juegos/trivia/red/mensajes';
import type { OpcionesDeCliente } from '../src/sala/nucleo/cliente';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria, type TransporteMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

export { semilla };

/** Preguntas de mentira: la correcta dice «sí» y las malas dicen «no». */
export const bancoDePrueba = (porMateria = 30): Banco =>
  Object.fromEntries(
    MATERIAS.map((m) => [
      m,
      Array.from({ length: porMateria }, (_, i): Pregunta => ({
        texto: `¿${m} ${i}?`,
        correcta: `sí ${m} ${i}`,
        malas: [`no ${m} ${i} a`, `no ${m} ${i} b`, `no ${m} ${i} c`],
        ...(i % 2 ? { dato: `Dato de ${m} ${i}.` } : {}),
      })),
    ]),
  ) as unknown as Banco;
export const BANCO = bancoDePrueba();

// --- Motor suelto ---

type SinQuien = AccionTrivia | { tipo: 'iniciar' | 'salir' | 'expulsar' } | { tipo: 'conexion'; conectado: boolean };

/** Sala de motor con jugadores a, b, c… y reloj a mano. */
export function sala(personas: number, opciones: Partial<Opciones> = {}, semillaDe = 1, banco = BANCO) {
  const azar = semilla(semillaDe);
  const s = {
    e: crearEstado({ ...DE_SIEMPRE, ...opciones }) as EstadoTrivia,
    ahora: 1_000,
    sinRed: false,
    azar,
    contexto: () => ({ ahora: s.ahora, azar, sinRed: s.sinRed, banco }),
    hacer(accion: SinQuien, jugadorId = 'a') {
      const r = aplicar(s.e, { ...accion, jugadorId } as Accion, s.contexto());
      s.e = r.estado;
      return r.negado;
    },
    unir(id: string) {
      const r = aplicar(s.e, { tipo: 'unir', jugadorId: id, apodo: id.toUpperCase() }, s.contexto());
      s.e = r.estado;
      return r.negado;
    },
    /** Como el pulso del anfitrión, revisa mientras pasa el tiempo: un hueco largo sería una suspensión. */
    pasar(ms: number) {
      for (let queda = ms; queda > 0; queda -= 1_000) {
        s.ahora += Math.min(queda, 1_000);
        s.e = avanzar(s.e, s.contexto());
      }
    },
    get p() {
      return s.e.partida!;
    },
    k: (id: string) => competidorDe(s.p.competidores, id)!,
    /** El competidor con la ruleta. */
    turno: () => s.p.competidores.find((k) => k.id === s.p.turno.de)!,
    iniciar: () => s.hacer({ tipo: 'iniciar' }),
    girar: (id = s.turno().capitan) => s.hacer({ tipo: 'girar', ronda: s.p.ronda }, id),
    /** Gira y la hace parar en la casilla pedida. */
    parar(casilla: Casilla) {
      if (s.p.fase === 'gira') s.girar();
      s.e = { ...s.e, partida: { ...s.p, casilla: RULETA.indexOf(casilla) } };
      s.pasar(GIRO_MS);
    },
    elegir: (materia: (typeof MATERIAS)[number], id = s.turno().capitan) => s.hacer({ tipo: 'elegir', partida: s.p.id, materia }, id),
    correcta: (id: string) => s.e.privado.vivas[s.p.va[s.k(id).id]!.materia]!.correcta,
    responder: (id: string, opcion: number) => s.hacer({ tipo: 'responder', ronda: s.p.ronda, opcion }, id),
    bien: (id: string) => s.responder(id, s.correcta(id)),
    /** `cual` de las tres malas. */
    mal: (id: string, cual = 1) => s.responder(id, (s.correcta(id) + cual) % 4),
    quitar: (id: string) => s.hacer({ tipo: 'quitar', ronda: s.p.ronda }, id),
    /** Responden todos los que van: bien los nombrados, mal el resto. */
    responden(...bien: string[]) {
      for (const k of s.p.competidores) {
        if (!(k.id in s.p.va)) continue;
        for (const id of k.miembros) if (s.p.fase === 'pregunta') bien.includes(id) || bien.includes(k.id) ? s.bien(id) : s.mal(id);
      }
    },
    seguir: () => s.pasar(RESULTADO_MS),
    /** Una ronda entera, hasta que empieza la siguiente. */
    ronda(casilla: Casilla, ...bien: string[]) {
      s.parar(casilla);
      s.responden(...bien);
      s.seguir();
    },
    /** Deja a alguien con lo que se diga. */
    poner(id: string, cambios: Partial<Competidor>) {
      s.e = structuredClone(s.e);
      Object.assign(s.k(id), cambios);
    },
  };
  for (let i = 0; i < personas; i++) s.unir(ids(personas)[i]!);
  return s;
}

/** a, b, c… */
export const ids = (cuantos: number) => Array.from({ length: cuantos }, (_, i) => String.fromCharCode(97 + i));

/** Una sala con la ruleta en manos de `a`, y después `b`, `c`… */
export function partida(personas: number, opciones: Partial<Opciones> = {}, semillaDe = 1) {
  const s = sala(personas, opciones, semillaDe);
  s.iniciar();
  s.e = structuredClone(s.e);
  s.p.competidores.sort((x, y) => x.id.localeCompare(y.id));
  s.p.turno.de = s.p.competidores[0]!.id;
  for (const k of s.p.competidores) k.capitan = k.miembros[0]!;
  return s;
}

/** Lo que siempre debe ser cierto. */
export function revisar(e: EstadoTrivia): void {
  const p = e.partida!;
  const ids = p.competidores.map((k) => k.id);
  expect(new Set(ids).size).toBe(ids.length);
  const miembros = p.competidores.flatMap((k) => k.miembros);
  expect(new Set(miembros).size).toBe(miembros.length);
  for (const id of miembros) expect(e.jugadores.some((j) => j.id === id)).toBe(true);
  for (const k of p.competidores) {
    expect(k.miembros).toContain(k.capitan);
    expect(k.focos).toBeGreaterThanOrEqual(0);
    expect(k.focos).toBeLessThanOrEqual(MAX_FOCOS);
    expect(new Set(k.personajes).size).toBe(k.personajes.length);
  }
  expect(e.sucesos.length).toBeLessThanOrEqual(MAX_SUCESOS);
  if (p.fase === 'finPartida') {
    expect([p.hasta, e.privado.pausa]).toEqual([null, null]);
    for (const id of p.ganadores) expect(ids).toContain(id);
    return;
  }
  expect(ids).toContain(p.turno.de);
  // O corre un reloj, o se espera a que vuelva alguien.
  expect(p.hasta === null).toBe(e.privado.pausa !== null);
  const activos = p.competidores.filter((k) => conectadosDe(k, e.jugadores).length).length;
  expect(e.privado.pausa !== null).toBe(activos < 2);
  expect(p.notas !== null).toBe(p.fase === 'resultado');
  if (p.fase === 'girando') expect(RULETA[p.casilla!]).toBeDefined();
  if (p.fase !== 'pregunta' && p.fase !== 'resultado') {
    expect(e.privado.vivas).toEqual({});
    expect(p.materia).toBeNull();
    return;
  }
  for (const id of Object.keys(p.va)) expect(ids).toContain(id);
  for (const { materia } of Object.values(p.va)) expect(e.privado.vivas[materia]!.opciones).toHaveLength(4);
  for (const [id, fuera] of Object.entries(e.privado.quitadas)) {
    expect(fuera).not.toContain(e.privado.vivas[p.va[id]!.materia]!.correcta);
  }
}

export const DATOS: DatosDeSala = {
  codigo: 'ABCDEF',
  titulo: 'x',
  ubicacion: 'PE',
  conClave: false,
  enLobby: true,
  entradaAbierta: true,
  anfitrionId: 'a',
  fotos: {},
  quietoEn: null,
};

// --- Sala en memoria ---

export const RETRASO = 20;
export const pasar = (ms = 300) => vi.advanceTimersByTimeAsync(ms);

export const abrir = (red: RedMemoria, extra: Partial<OpcionesAnfitrion> = {}): Promise<Anfitrion> =>
  crearAnfitrion({
    transport: red.transporte(),
    opciones: DE_SIEMPRE,
    banco: BANCO,
    apodo: null,
    titulo: 'Trivia',
    ubicacion: 'PE',
    enLobby: true,
    ahora: Date.now,
    fecha: Date.now,
    azar: semilla(7),
    ...extra,
  });

export type Invitado = Cliente & { equipo: TransporteMemoria };

export const invitar = (red: RedMemoria, codigo: string, apodo: string, extra: Partial<OpcionesDeCliente> = {}, equipo = red.transporte()): Invitado =>
  Object.assign(new Cliente({ transport: equipo, codigo, apodo, ahora: Date.now, ...extra }), { equipo });

/** El estado del motor, con lo privado. */
export const motorDe = (a: Anfitrion) => (a as unknown as { motor: EstadoTrivia }).motor;

/** Lo que el anfitrión mandaría ahora a ese destinatario. */
export const vistaDe = (a: Anfitrion, para: string | null) => (a as unknown as { vistaDe(p: string | null): VistaTrivia }).vistaDe(para);
