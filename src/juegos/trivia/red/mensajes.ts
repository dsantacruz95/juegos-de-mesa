// Protocolo 502, el de Trivia. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import type { DatosDeSala } from '../../../sala/nucleo/juego';
import { camposDeHola, camposDeSala, Emote, EmoteDeOtro, entero, Fin, id, MOTIVOS_RECHAZO, numero, Ping, Pong, Salir, texto } from '../../../sala/nucleo/mensajes';
import {
  MAX_DESEMPATES,
  MAX_EQUIPOS,
  MAX_FOCOS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  METAS,
  MIN_EQUIPOS,
  OPCIONES,
  RULETA,
  SEGUIDAS,
  SEGUNDOS,
  type Competidor,
  type EstadoTrivia,
  type Jugador,
  type Nota,
  type Opciones,
  type Partida,
  type Suceso,
} from '../motor';
import { MATERIAS, type Materia } from '../preguntas/tipos';

export const VERSION = 502;
/** 8 caras y 6 frases. */
export const EMOTES = 14;

/** Lo que se ve de una pregunta: nunca dice cuál es la correcta. */
export interface PreguntaPublica {
  texto: string;
  opciones: string[];
}

/** La respuesta. Solo existe desde que la ronda se cerró. */
export interface Solucion {
  correcta: number;
  dato: string | null;
}

/** Lo que vale para todos, sin los competidores ni la pregunta, que van aparte para no repetirlos. */
export type PartidaPublica = Omit<Partida, 'competidores' | 'notas'>;

/** Lo que solo recibe cada quien, o cada equipo. */
export interface Mia {
  /** El personaje que ya eligió para su siguiente pregunta. */
  elegido: Materia | null;
  /** La suya, si va por un personaje de otra materia. Null si responde la de todos. */
  pregunta: PreguntaPublica | null;
  /** Lo respondido por él y, por equipos, por los suyos. */
  votos: Record<string, number>;
  quitadas: number[];
  /** La respuesta de `pregunta`. */
  solucion: Solucion | null;
}

export interface VistaTrivia extends DatosDeSala {
  opciones: Opciones;
  jugadores: Jugador[];
  partida: PartidaPublica | null;
  competidores: Competidor[];
  pregunta: PreguntaPublica | null;
  /** Quiénes respondieron ya: un bit por cada lugar de `jugadores`. */
  respondieron: number;
  solucion: Solucion | null;
  /** Con la ronda cerrada. La opción solo sale de quien respondió la pregunta de todos. */
  notas: Record<string, Nota> | null;
  /** Null para quien mira y para el tablero. */
  mia: Mia | null;
  sucesos: Suceso[];
}

// --- Cliente a anfitrión ---

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  ...camposDeHola,
  mirar: v.optional(v.literal(true)),
});

const materia = v.picklist(MATERIAS);
const hasta = (maximo: number) => v.pipe(entero, v.minValue(0), v.maxValue(maximo));
const opcion = hasta(OPCIONES - 1);

/** Configurar, mezclar los equipos y terminar no están: solo se hacen en la pestaña que dirige. */
export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({ tipo: v.literal('girar'), ronda: entero }),
  v.strictObject({ tipo: v.literal('elegir'), partida: entero, materia }),
  v.strictObject({ tipo: v.literal('responder'), ronda: entero, opcion }),
  v.strictObject({ tipo: v.literal('quitar'), ronda: entero }),
  v.strictObject({ tipo: v.literal('equipo'), equipo: hasta(MAX_EQUIPOS - 1) }),
  Emote,
  Ping,
  Salir,
]);

// --- Anfitrión a cliente ---

const opciones = v.strictObject({
  equipos: v.pipe(hasta(MAX_EQUIPOS), v.check((n) => n === 0 || n >= MIN_EQUIPOS)),
  meta: v.picklist(METAS),
  segundos: v.picklist(SEGUNDOS),
});
const jugadores = v.pipe(
  v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean(), equipo: v.nullable(hasta(MAX_EQUIPOS - 1)) })),
  v.maxLength(MAX_JUGADORES),
);
const ids = v.pipe(v.array(id), v.maxLength(MAX_JUGADORES));
const competidores = v.pipe(
  v.array(
    v.strictObject({
      id,
      nombre: texto(64),
      miembros: ids,
      capitan: id,
      focos: hasta(MAX_FOCOS),
      personajes: v.pipe(v.array(materia), v.maxLength(MATERIAS.length)),
      comodin: v.boolean(),
    }),
  ),
  v.maxLength(MAX_JUGADORES),
);
const camposDePartida = {
  id: entero,
  fase: v.picklist(['gira', 'girando', 'elige', 'pregunta', 'resultado', 'finPartida']),
  ronda: entero,
  hasta: v.nullable(numero),
  turno: v.strictObject({ de: id, seguidas: hasta(SEGUIDAS) }),
  casilla: v.nullable(hasta(RULETA.length - 1)),
  materia: v.nullable(materia),
  va: v.record(id, v.strictObject({ materia, por: v.picklist(['foco', 'doble', 'personaje', 'viti']) })),
  desempate: v.nullable(v.strictObject({ entre: ids, van: hasta(MAX_DESEMPATES) })),
  ganadores: ids,
};
const partida = v.nullable(v.strictObject(camposDePartida));
const camposDePregunta = { texto: texto(200), opciones: v.pipe(v.array(texto(80)), v.length(OPCIONES)) };
const pregunta = v.nullable(v.strictObject(camposDePregunta));
const camposDeSolucion = { correcta: opcion, dato: v.nullable(texto(200)) };
const solucion = v.nullable(v.strictObject(camposDeSolucion));
const notas = v.nullable(v.record(id, v.strictObject({ opcion: v.nullable(opcion), acerto: v.boolean() })));
const respondieron = hasta(2 ** MAX_JUGADORES - 1);
const votos = v.record(id, opcion);
const quitadas = v.pipe(v.array(opcion), v.maxLength(2));
const mia = v.nullable(v.strictObject({ elegido: v.nullable(materia), pregunta, votos, quitadas, solucion }));
const suceso: v.GenericSchema<unknown, Suceso> = v.variant('tipo', [
  v.strictObject({ id: entero, tipo: v.picklist(['empieza', 'desempate', 'fin']) }),
  v.strictObject({ id: entero, tipo: v.literal('personaje'), de: id, materia }),
  v.strictObject({ id: entero, tipo: v.literal('salio'), apodo: texto(64) }),
]);
const sucesos = v.pipe(v.array(suceso), v.maxLength(MAX_SUCESOS));

const camposDeJuego = { opciones, jugadores, partida, competidores, pregunta, respondieron, solucion, notas, mia, sucesos };
const Vista: v.GenericSchema<unknown, VistaTrivia> = v.strictObject({ ...camposDeSala, ...camposDeJuego });

const porMateria = <S extends v.GenericSchema>(de: S) => v.record(materia, de);

/** El estado entero del motor, para seguirlo desde otro navegador. Lleva las respuestas: solo va en la copia. */
export const Guardado = v.strictObject({
  jugadores,
  opciones,
  partida: v.nullable(v.strictObject({ ...camposDePartida, competidores, notas })),
  sucesos,
  version: entero,
  privado: v.strictObject({
    vivas: porMateria(v.strictObject({ ...camposDePregunta, ...camposDeSolucion })),
    respuestas: votos,
    quitadas: v.record(id, quitadas),
    elegidos: v.record(id, materia),
    usadas: porMateria(v.pipe(v.array(entero), v.maxLength(500))),
    tope: numero,
    pausa: v.nullable(v.strictObject({ desde: numero, resta: numero })),
    siguienteId: entero,
    revisado: v.nullable(numero),
  }),
}) as v.GenericSchema<unknown, EstadoTrivia>;

const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  opciones: v.optional(opciones),
  jugadores: v.optional(jugadores),
  partida: v.optional(partida),
  competidores: v.optional(competidores),
  pregunta: v.optional(pregunta),
  respondieron: v.optional(respondieron),
  solucion: v.optional(solucion),
  notas: v.optional(notas),
  mia: v.optional(mia),
  /** Solo los nuevos. */
  sucesos: v.optional(sucesos),
};
const Cambio = v.strictObject(cambio);
export type Cambio = v.InferOutput<typeof Cambio>;

export const MensajeAnfitrion = v.variant('tipo', [
  v.strictObject({ tipo: v.literal('bienvenida'), jugadorId: v.nullable(id), seq: entero, estado: Vista }),
  v.strictObject({ tipo: v.literal('cambio'), seq: entero, ...cambio }),
  v.strictObject({
    tipo: v.literal('rechazo'),
    motivo: v.picklist([...MOTIVOS_RECHAZO, 'sin_lugar_para_mirar']),
    esperaMs: v.optional(numero),
  }),
  v.strictObject({
    tipo: v.literal('negado'),
    accion: v.picklist(['girar', 'elegir', 'responder', 'quitar', 'equipo']),
    motivo: v.picklist(['a_destiempo', 'no_te_toca', 'no_juegas', 'sin_comodin', 'en_curso', 'en_pausa']),
  }),
  EmoteDeOtro,
  Pong,
  Fin,
]);
