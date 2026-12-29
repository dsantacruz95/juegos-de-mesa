// Las reglas de Ludo. Quien dirige resuelve cada tiro de una vez; las pantallas lo cuentan después.
import type { Contexto } from '../../../sala/nucleo/juego';
import {
  AUTOMATICO_MS,
  BASE,
  GRACIA_MS,
  HUECO_MS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  META,
  MIN_JUGADORES,
  REMATE_MS,
  SEGUNDOS_POR_DEFECTO,
  VENCIDOS_PARA_AUTOMATICO,
} from './constantes';
import { distintas, equipoDe, jugadasDe, mejorJugada } from './jugadas';
import { duraDe } from './ritmo';
import type {
  Accion,
  Color,
  DatosSuceso,
  EstadoLudo,
  Jugada,
  MotivoLocal,
  MotivoNegado,
  Numero,
  Opciones,
  Partida,
  Puesto,
  Resultado,
  Solo,
  Turno,
} from './tipos';

/** El orden en que se reparten las casas: con dos quedan enfrentadas. */
const CASAS: readonly Color[] = [0, 2, 1, 3];

/** Hasta dónde llega lo que ya hay que contar: ahí empieza el siguiente suceso. */
interface Cursor {
  t: number;
}

export function crearEstado(opciones: Opciones = { modo: 'todos', largo: 'rapido', segundos: SEGUNDOS_POR_DEFECTO }): EstadoLudo {
  return {
    jugadores: [],
    opciones: { ...opciones },
    partida: null,
    sucesos: [],
    version: 0,
    privado: { siguienteId: 1, revisado: null },
  };
}

export function aplicar(estado: EstadoLudo, accion: Accion, contexto: Contexto): Resultado {
  const nuevo = avanzar(estado, contexto);
  const e = structuredClone(nuevo);
  const negado = ejecutar(e, accion, contexto);
  if (negado) return { estado: nuevo.version === estado.version ? estado : nuevo, negado };
  e.version++;
  return { estado: e, negado: null };
}

/** Aplica lo vencido hasta `ahora`. Debe llamarse al menos cada `HUECO_MS`. */
export function avanzar(estado: EstadoLudo, { ahora, azar, sinRed }: Contexto): EstadoLudo {
  const { revisado } = estado.privado;
  const hueco = revisado === null ? 0 : ahora - revisado;
  const enJuego = !!estado.partida?.turno;
  // Detenido, o tras una suspensión del equipo, los relojes se corren por todo el hueco.
  const corre = enJuego && (sinRed ? hueco > 0 : hueco > HUECO_MS);
  const vencio = !sinRed && !corre && enJuego && ahora >= vence(estado);
  // Sin nada que mover no hace falta copiar el estado: nadie lo modifica en sitio.
  if (!corre && !vencio) return { ...estado, privado: { ...estado.privado, revisado: ahora } };
  const e = structuredClone(estado);
  e.privado.revisado = ahora;
  if (corre) {
    const turno = e.partida!.turno!;
    turno.desde += hueco;
    if (turno.limite !== null) turno.limite += hueco;
    if (e.privado.repuesto) e.privado.repuesto.tope += hueco;
    if (sinRed) return e;
  }
  if (ahora >= vence(e)) jugarSolo(e, { ahora, azar });
  e.version++;
  return e;
}

/** Desde cuándo juega el automático por quien tiene el turno. */
function vence(e: EstadoLudo): number {
  const turno = e.partida!.turno!;
  if (enAutomatico(e, puestoDe(e.partida!, turno.color))) return turno.desde + AUTOMATICO_MS;
  return turno.limite === null ? Infinity : turno.limite + GRACIA_MS;
}

const enAutomatico = (e: EstadoLudo, p: Puesto) =>
  p.vencidos >= VENCIDOS_PARA_AUTOMATICO || !e.jugadores.find((j) => j.id === p.jugadorId)?.conectado;

function jugarSolo(e: EstadoLudo, contexto: Contexto): void {
  const p = e.partida!;
  const turno = p.turno!;
  const puesto = puestoDe(p, turno.color);
  const cursor = cursorDe(p, contexto.ahora);
  const solo = enAutomatico(e, puesto) ? 'ausente' : 'tiempo';
  if (solo === 'tiempo' && ++puesto.vencidos === VENCIDOS_PARA_AUTOMATICO) anotar(e, { tipo: 'automatico', color: puesto.color }, cursor);
  if (turno.paso === 'tirar') tirar(e, contexto, cursor, solo);
  else jugar(e, mejorJugada(distintas(jugadasDe(p, turno.mueve, turno.dado!))), turno.dado!, cursor, solo);
}

// --- Acciones ---

function ejecutar(e: EstadoLudo, accion: Accion, contexto: Contexto): Resultado['negado'] {
  switch (accion.tipo) {
    case 'unir': {
      if (e.jugadores.length >= MAX_JUGADORES) return 'sala_llena';
      if (buscar(e, accion.jugadorId)) return 'no_existe';
      const color = CASAS.find((c) => !e.jugadores.some((j) => j.color === c))!;
      // Con la partida empezada queda sin puesto, a la espera de la siguiente.
      e.jugadores.push({ id: accion.jugadorId, apodo: accion.apodo, conectado: true, color });
      return null;
    }
    case 'conexion':
      return conectar(e, accion.jugadorId, accion.conectado, contexto);
    case 'salir':
    case 'expulsar':
      return retirar(e, accion.jugadorId, contexto);
    case 'iniciar':
      return iniciar(e, contexto);
    case 'tirar':
    case 'mover': {
      const p = e.partida;
      const turno = p?.turno;
      if (!p || !turno || turno.id !== accion.turnoId) return 'no_es_tu_turno';
      const puesto = puestoDe(p, turno.color);
      if (puesto.jugadorId !== accion.jugadorId || !buscar(e, accion.jugadorId)) return 'no_es_tu_turno';
      if (turno.paso !== (accion.tipo === 'tirar' ? 'tirar' : 'elegir')) return 'jugada_invalida';
      const cursor = cursorDe(p, contexto.ahora);
      if (accion.tipo === 'tirar') {
        puesto.vencidos = 0;
        tirar(e, contexto, cursor);
        return null;
      }
      const jugada = jugadasDe(p, turno.mueve, turno.dado!).find((j) => j.ficha === accion.ficha);
      if (!jugada) return 'jugada_invalida';
      puesto.vencidos = 0;
      jugar(e, jugada, turno.dado!, cursor);
      return null;
    }
    case 'volvi': {
      const puesto = e.partida?.turno && e.partida.puestos.find((x) => x.jugadorId === accion.jugadorId);
      if (!puesto) return 'no_es_tu_turno';
      const turno = e.partida!.turno!;
      if (puesto.vencidos >= VENCIDOS_PARA_AUTOMATICO && turno.color === puesto.color) reiniciarReloj(e, turno, contexto.ahora);
      puesto.vencidos = 0;
      return null;
    }
    case 'color': {
      if (e.partida?.fase === 'jugando') return 'en_curso';
      const jugador = buscar(e, accion.jugadorId);
      if (!jugador) return 'no_existe';
      if (e.jugadores.some((j) => j !== jugador && j.color === accion.color)) return 'color_ocupado';
      jugador.color = accion.color;
      return null;
    }
    case 'acomodar': {
      if (e.partida?.fase === 'jugando') return 'en_curso';
      const jugador = buscar(e, accion.quien);
      if (!jugador) return 'no_existe';
      // Si la casa está ocupada, se intercambian.
      const otro = e.jugadores.find((j) => j.color === accion.color);
      if (otro) otro.color = jugador.color;
      jugador.color = accion.color;
      return null;
    }
    case 'opciones':
      if (e.partida?.fase === 'jugando') return 'en_curso';
      e.opciones = { ...accion.opciones };
      return null;
  }
}

function conectar(e: EstadoLudo, jugadorId: string, conectado: boolean, { ahora }: Contexto): MotivoLocal | null {
  const jugador = buscar(e, jugadorId);
  if (!jugador) return 'no_existe';
  // Repetir lo que ya se sabe no toca el reloj.
  if (jugador.conectado === conectado) return null;
  jugador.conectado = conectado;
  const puesto = e.partida?.puestos.find((p) => p.jugadorId === jugadorId);
  const turno = e.partida?.turno;
  if (!puesto) return null;
  if (conectado) puesto.vencidos = 0;
  if (turno && turno.color === puesto.color) {
    if (conectado) volverAlTurno(e, turno, ahora);
    // La espera del automático cuenta desde que se fue, no desde que empezó su turno.
    else turno.desde = Math.max(turno.desde, ahora);
  }
  return null;
}

/** El tiempo entero se devuelve una vez por turno: si no, saliendo y volviendo no se acababa nunca. */
function volverAlTurno(e: EstadoLudo, turno: Turno, ahora: number): void {
  const { repuesto } = e.privado;
  if (repuesto?.turno !== turno.id) {
    reiniciarReloj(e, turno, ahora);
    if (turno.limite !== null) e.privado.repuesto = { turno: turno.id, tope: turno.limite + REMATE_MS };
  } else if (turno.limite !== null) {
    // Otro corte breve al filo del límite no hace perder el turno, pero hay un tope.
    turno.limite = Math.min(repuesto.tope, Math.max(turno.limite, ahora + REMATE_MS));
  }
}

function iniciar(e: EstadoLudo, { ahora, azar }: Contexto): MotivoNegado | MotivoLocal | null {
  if (e.partida?.fase === 'jugando') return 'en_curso';
  const { modo, largo } = e.opciones;
  const juegan = e.jugadores.filter((j) => j.conectado).sort((a, b) => a.color - b.color);
  if (juegan.length < (modo === 'parejas' ? MAX_JUGADORES : MIN_JUGADORES)) return 'faltan_jugadores';
  const p: Partida = {
    fase: 'jugando',
    modo,
    largo,
    puestos: juegan.map(({ id, apodo, color }) => ({
      color,
      jugadorId: id,
      apodo,
      // En rápido, una de las dos ya está en la salida.
      fichas: largo === 'rapido' ? [0, BASE] : [BASE, BASE, BASE, BASE],
      vencidos: 0,
    })),
    turno: null,
    orden: [],
  };
  e.partida = p;
  const primero = p.puestos[Math.floor(azar() * p.puestos.length)]!.color;
  const cursor = { t: ahora };
  anotar(e, { tipo: 'empieza', color: primero }, cursor);
  nuevoTurno(e, primero, 0, cursor);
  return null;
}

/** Salir y expulsar son lo mismo. En parejas el color sigue jugando solo; en todos contra todos se retira. */
function retirar(e: EstadoLudo, jugadorId: string, { ahora }: Contexto): MotivoLocal | null {
  const jugador = buscar(e, jugadorId);
  if (!jugador) return 'no_existe';
  e.jugadores.splice(e.jugadores.indexOf(jugador), 1);
  const p = e.partida;
  const puesto = p?.puestos.find((x) => x.jugadorId === jugadorId);
  // Terminada la partida, las fichas finales se quedan como están.
  if (!p?.turno || !puesto) return null;
  const cursor = cursorDe(p, ahora);
  const sigue = p.modo === 'parejas';
  anotar(e, { tipo: 'salio', color: puesto.color, apodo: puesto.apodo, ...(sigue && { sigue }) }, cursor);
  if (sigue) {
    puesto.salio = true;
    if (p.puestos.some((x) => x !== puesto && x.salio && equipoDe(x.color, p.modo) === equipoDe(puesto.color, p.modo))) detener(e, cursor);
    else if (p.turno.color === puesto.color) p.turno.desde = cursor.t;
    return null;
  }
  p.puestos.splice(p.puestos.indexOf(puesto), 1);
  if (p.puestos.length < MIN_JUGADORES) detener(e, cursor);
  else if (p.turno.color === puesto.color) nuevoTurno(e, siguiente(p, puesto.color), 0, cursor);
  return null;
}

function detener(e: EstadoLudo, cursor: Cursor): void {
  e.partida = null;
  anotar(e, { tipo: 'partida_detenida' }, cursor);
}

// --- El tiro ---

function tirar(e: EstadoLudo, { azar }: Contexto, cursor: Cursor, solo?: Exclude<Solo, 'unica'>): void {
  const p = e.partida!;
  const turno = p.turno!;
  const n = (1 + Math.floor(azar() * 6)) as Numero;
  const tresSeis = n === 6 && turno.seises === 2;
  const jugadas = tresSeis ? [] : distintas(jugadasDe(p, turno.mueve, n));
  const nada = tresSeis
    ? 'tres_seis'
    : jugadas.length
      ? undefined
      : puestoDe(p, turno.mueve).fichas.some((a) => a !== BASE && a < META && a + n > META)
        ? 'exacto'
        : 'sin_jugada';
  anotar(e, { tipo: 'dado', color: turno.color, n, ...(nada && { nada }), ...(solo && { solo }) }, cursor);
  if (nada) {
    if (n === 6 && !tresSeis) nuevoTurno(e, turno.color, (turno.seises + 1) as 1 | 2, cursor);
    else nuevoTurno(e, siguiente(p, turno.color), 0, cursor);
  } else if (jugadas.length === 1) {
    jugar(e, jugadas[0]!, n, cursor, solo ?? 'unica');
  } else {
    p.turno = { ...turno, id: e.privado.siguienteId++, paso: 'elegir', dado: n, ...reloj(e, cursor.t) };
  }
}

function jugar(e: EstadoLudo, { ficha, de, a, come }: Jugada, n: Numero, cursor: Cursor, solo?: Solo): void {
  const p = e.partida!;
  const { color, mueve, seises } = p.turno!;
  puestoDe(p, mueve).fichas[ficha] = a;
  for (const c of come) puestoDe(p, c.color).fichas[c.ficha] = BASE;
  anotar(e, { tipo: 'mueve', color: mueve, ficha, de, a, come, ...(mueve !== color && { por: color }), ...(solo && { solo }) }, cursor);

  const equipo = p.puestos.filter((x) => equipoDe(x.color, p.modo) === equipoDe(mueve, p.modo));
  if (equipo.every(enLaMeta)) return ganar(e, equipo.map((x) => x.color), mueve, cursor);
  // Un solo tiro extra aunque coincidan los motivos, y solo los 6 seguidos se cuentan.
  if (n === 6) nuevoTurno(e, color, (seises + 1) as 1 | 2, cursor);
  else if (come.length || a === META) nuevoTurno(e, color, 0, cursor);
  else nuevoTurno(e, siguiente(p, color), 0, cursor);
}

function ganar(e: EstadoLudo, equipo: Color[], primero: Color, cursor: Cursor): void {
  const p = e.partida!;
  const avanzado = (x: Puesto) => x.fichas.reduce((suma, a) => suma + a, 0);
  const demas = p.puestos.filter((x) => !equipo.includes(x.color)).sort((a, b) => avanzado(b) - avanzado(a));
  p.orden = [primero, ...equipo.filter((c) => c !== primero), ...demas.map((x) => x.color)];
  p.fase = 'finPartida';
  p.turno = null;
  anotar(e, { tipo: 'gana', orden: [...p.orden] }, cursor);
}

// --- Turno y sucesos ---

const buscar = (e: EstadoLudo, id: string) => e.jugadores.find((j) => j.id === id);
const puestoDe = (p: Partida, color: Color) => p.puestos.find((x) => x.color === color)!;
const enLaMeta = (p: Puesto) => p.fichas.every((a) => a === META);
const siguiente = (p: Partida, color: Color): Color => (p.puestos.find((x) => x.color > color) ?? p.puestos[0]!).color;

/** En parejas, con las propias en la meta se mueven las del compañero. */
function mueveDe(p: Partida, color: Color): Color {
  if (p.modo !== 'parejas' || !enLaMeta(puestoDe(p, color))) return color;
  return ((color + 2) % 4) as Color;
}

const reloj = (e: EstadoLudo, desde: number): Pick<Turno, 'desde' | 'limite'> => ({
  desde,
  limite: e.opciones.segundos === null ? null : desde + e.opciones.segundos * 1_000,
});

const reiniciarReloj = (e: EstadoLudo, turno: Turno, ahora: number) => Object.assign(turno, reloj(e, Math.max(turno.desde, ahora)));

function nuevoTurno(e: EstadoLudo, color: Color, seises: Turno['seises'], cursor: Cursor): void {
  const p = e.partida!;
  p.turno = { id: e.privado.siguienteId++, color, mueve: mueveDe(p, color), paso: 'tirar', dado: null, seises, ...reloj(e, cursor.t) };
}

const cursorDe = (p: Partida, ahora: number): Cursor => ({ t: Math.max(ahora, p.turno?.desde ?? ahora) });

function anotar(e: EstadoLudo, datos: DatosSuceso, cursor: Cursor): void {
  e.sucesos = [...e.sucesos, { ...datos, id: e.privado.siguienteId++, t: cursor.t }].slice(-MAX_SUCESOS);
  cursor.t += duraDe(datos);
}
