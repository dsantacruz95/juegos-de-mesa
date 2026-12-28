// Protocolo 102, el de BINGO. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import type { DatosDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import { camposDeHola, camposDeSala, entero, Fin, id, MOTIVOS_RECHAZO, numero, Ping, Pong, Salir, texto } from '../../../sala/nucleo/mensajes';
import {
  BOLILLAS,
  cartillaValida,
  IDS_FIGURA,
  MAX_ENTREGADAS,
  MAX_JUGADORES,
  MAX_SUCESOS,
  objetivoValido,
  type Canto,
  type EstadoBingo,
  type Ganador,
  type Objetivo,
  type Puesto,
  type Suceso,
} from '../motor';

export const VERSION = 102;

export interface JugadorBingo extends JugadorDeSala {
  /** Tiene cartilla. Quien llega con la partida en curso espera a la siguiente. */
  juega: boolean;
}

export interface PartidaPublica {
  id: number;
  fase: 'jugando' | 'finPartida';
  /** Solo la última. */
  bolilla: number | null;
  /** Cuántas han salido; con `id`, identifica a la última. */
  van: number;
  cantos: Canto[];
  /** La cartilla del propio cantador mientras canta BINGO, para que todos puedan revisarla. */
  delCantador: number[] | null;
  ganador: Ganador | null;
}

/** Lo que recibe un destinatario. No hay ningún campo donde quepa el historial. */
export interface VistaBingo extends DatosDeSala {
  objetivo: Objetivo;
  jugadores: JugadorBingo[];
  partida: PartidaPublica | null;
  /** Lo suyo. Null para quien mira, para el cantador sin cartilla y para quien espera la siguiente. */
  mia: Puesto | null;
  sucesos: Suceso[];
}

// --- Cliente a anfitrión ---

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  ...camposDeHola,
  mirar: v.optional(v.literal(true)),
});

const bolilla = v.pipe(v.number(), v.integer(), v.minValue(1), v.maxValue(BOLILLAS));

/** Sacar, aceptar, rechazar, terminar y cambiar la figura no están: solo se hacen en la pestaña que dirige. */
export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({ tipo: v.literal('marcar'), partida: entero, numero: bolilla }),
  v.strictObject({ tipo: v.literal('cantar'), partida: entero }),
  v.strictObject({ tipo: v.literal('cambiar'), cartilla: entero }),
  Ping,
  Salir,
]);

// --- Anfitrión a cliente ---

const numeros = v.pipe(v.array(entero), v.check((lista) => cartillaValida(lista)));
const casillas = v.pipe(entero, v.minValue(0), v.maxValue(2 ** 25 - 1));
const objetivo = v.pipe(v.strictObject({ figura: v.picklist(IDS_FIGURA), casillas }), v.check(objetivoValido));
const jugadores = v.pipe(
  v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean(), juega: v.boolean() })),
  v.maxLength(MAX_JUGADORES),
);
const fase = v.picklist(['jugando', 'finPartida']);
const van = v.pipe(entero, v.minValue(0), v.maxValue(BOLILLAS));
const cantos = v.pipe(v.array(v.strictObject({ id: entero, jugadorId: id })), v.maxLength(MAX_JUGADORES));
const ganador = v.nullable(v.strictObject({ jugadorId: id, apodo: texto(64), numeros, casillas }));
const partida = v.nullable(
  v.strictObject({
    id: entero,
    fase,
    bolilla: v.nullable(bolilla),
    van,
    cantos,
    delCantador: v.nullable(numeros),
    ganador,
  }),
);
const puesto = v.strictObject({
  cartilla: v.strictObject({ id: entero, numeros, reemplazo: v.boolean() }),
  marcas: casillas,
  castigo: v.nullable(v.strictObject({ errores: entero, numero: bolilla, hasta: numero })),
  rechazo: v.nullable(v.strictObject({ van: entero, hasta: v.nullable(numero) })),
});
const mia = v.nullable(puesto);
const suceso: v.GenericSchema<unknown, Suceso> = v.variant('tipo', [
  v.strictObject({ id: entero, tipo: v.picklist(['empieza', 'sin_ganador', 'objetivo', 'partida_detenida']) }),
  v.strictObject({ id: entero, tipo: v.picklist(['canta', 'rechazado', 'gana']), jugadorId: id }),
  v.strictObject({ id: entero, tipo: v.literal('salio'), apodo: texto(64) }),
]);
const sucesos = v.pipe(v.array(suceso), v.maxLength(MAX_SUCESOS));

const Vista: v.GenericSchema<unknown, VistaBingo> = v.strictObject({ ...camposDeSala, objetivo, jugadores, partida, mia, sucesos });

/** El estado entero del motor, para seguirlo desde otro navegador. Lleva el historial: solo va en la copia. */
export const Guardado: v.GenericSchema<unknown, EstadoBingo> = v.strictObject({
  jugadores: v.pipe(v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean() })), v.maxLength(MAX_JUGADORES)),
  objetivo,
  partida: v.nullable(v.strictObject({ id: entero, fase, cantos, ganador })),
  sucesos,
  version: entero,
  privado: v.strictObject({
    puestos: v.record(id, puesto),
    salidas: v.pipe(v.array(bolilla), v.maxLength(BOLILLAS)),
    sacarDesde: numero,
    cambiarDesde: v.record(id, numero),
    entregadas: v.pipe(v.array(texto(32)), v.maxLength(MAX_ENTREGADAS)),
    siguienteCartilla: entero,
    siguienteId: entero,
    revisado: v.nullable(numero),
  }),
});

const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  objetivo: v.optional(objetivo),
  jugadores: v.optional(jugadores),
  partida: v.optional(partida),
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
    accion: v.picklist(['marcar', 'cantar', 'cambiar']),
    motivo: v.picklist(['a_destiempo', 'no_juegas', 'castigado', 'incompleto', 'rechazado', 'en_curso', 'muy_pronto']),
  }),
  Pong,
  Fin,
]);
