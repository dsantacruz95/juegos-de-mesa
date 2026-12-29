// Protocolo 402, el de Ludo. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import type { DatosDeSala } from '../../../sala/nucleo/juego';
import { camposDeHola, camposDeSala, Emote, EmoteDeOtro, entero, Fin, id, MOTIVOS_RECHAZO, numero, Ping, Pong, Salir, texto } from '../../../sala/nucleo/mensajes';
import {
  BASE,
  jugadasDe,
  MAX_JUGADORES,
  MAX_SUCESOS,
  META,
  MIN_JUGADORES,
  type EstadoLudo,
  type JugadorLudo,
  type Opciones,
  type Partida,
  type Suceso,
} from '../motor';

export const VERSION = 402;
/** Caras y frases (0 a 39) y objetos que se lanzan (40 a 59). */
export const EMOTES = 60;

/** Lo que recibe cualquiera: en Ludo no hay secretos. */
export interface VistaLudo extends DatosDeSala {
  jugadores: JugadorLudo[];
  opciones: Opciones;
  partida: Partida | null;
  sucesos: Suceso[];
  /** La hora de la sala al enviarlo. Sirve para situar los sucesos antes de haber medido el reloj. */
  hora: number;
}

const color = v.picklist([0, 1, 2, 3]);

// --- Cliente a anfitrión ---

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  ...camposDeHola,
  mirar: v.optional(v.literal(true)),
});

/** `acomodar` y `opciones` no están: solo se hacen en la pestaña que dirige. */
export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({ tipo: v.literal('tirar'), turnoId: entero }),
  v.strictObject({ tipo: v.literal('mover'), turnoId: entero, ficha: v.picklist([0, 1, 2, 3]) }),
  v.strictObject({ tipo: v.literal('volvi') }),
  v.strictObject({ tipo: v.literal('color'), color }),
  Emote,
  Ping,
  Salir,
]);

// --- Anfitrión a cliente ---

const avance = v.pipe(entero, v.minValue(BASE), v.maxValue(META));
const ficha = v.picklist([0, 1, 2, 3]);
const n = v.picklist([1, 2, 3, 4, 5, 6]);
const modo = v.picklist(['todos', 'parejas']);
const largo = v.picklist(['clasico', 'rapido']);
const opciones = v.strictObject({ modo, largo, segundos: v.nullable(v.picklist([15, 30])) });
const jugadores = v.pipe(
  v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean(), color })),
  v.maxLength(MAX_JUGADORES),
);
const orden = v.pipe(v.array(color), v.maxLength(MAX_JUGADORES));

const puesto = v.strictObject({
  color,
  jugadorId: id,
  apodo: texto(64),
  fichas: v.pipe(v.array(avance), v.minLength(2), v.maxLength(4)),
  vencidos: entero,
  salio: v.optional(v.literal(true)),
});
const turno = v.strictObject({
  id: entero,
  color,
  mueve: color,
  paso: v.picklist(['tirar', 'elegir']),
  dado: v.nullable(n),
  seises: v.picklist([0, 1, 2]),
  desde: numero,
  limite: v.nullable(numero),
});
const distintos = (colores: readonly number[]) => new Set(colores).size === colores.length;

/** Lo que el motor y las pantallas dan por hecho: si no se cumple, se romperían. */
function coherente({ fase, modo, largo, puestos, turno, orden }: Partida): boolean {
  if (puestos.length < (modo === 'parejas' ? MAX_JUGADORES : MIN_JUGADORES)) return false;
  // En orden de turno, que es el de los colores, y con las fichas de ese largo.
  if (!puestos.every((p, i) => (i === 0 || puestos[i - 1]!.color < p.color) && p.fichas.length === (largo === 'rapido' ? 2 : 4))) return false;
  const de = (color: number) => puestos.some((p) => p.color === color);
  if (fase === 'finPartida') return !turno && orden.length === puestos.length && distintos(orden) && orden.every(de);
  if (!turno || orden.length > 0 || !de(turno.color)) return false;
  if (turno.mueve !== turno.color && !(modo === 'parejas' && turno.mueve === (turno.color + 2) % 4)) return false;
  if (turno.paso === 'tirar') return turno.dado === null;
  return turno.dado !== null && jugadasDe({ fase, modo, largo, puestos, turno, orden }, turno.mueve, turno.dado).length > 0;
}

const partida = v.nullable(
  v.pipe(
    v.strictObject({
      fase: v.picklist(['jugando', 'finPartida']),
      modo,
      largo,
      puestos: v.pipe(v.array(puesto), v.maxLength(MAX_JUGADORES)),
      turno: v.nullable(turno),
      orden,
    }),
    v.check(coherente),
  ),
);

const comun = { id: entero, t: numero };
const solo = v.picklist(['tiempo', 'ausente']);
const suceso: v.GenericSchema<unknown, Suceso> = v.variant('tipo', [
  v.strictObject({ ...comun, tipo: v.picklist(['empieza', 'automatico']), color }),
  v.strictObject({
    ...comun,
    tipo: v.literal('dado'),
    color,
    n,
    nada: v.optional(v.picklist(['sin_jugada', 'exacto', 'tres_seis'])),
    solo: v.optional(solo),
  }),
  v.strictObject({
    ...comun,
    tipo: v.literal('mueve'),
    color,
    ficha,
    de: avance,
    a: avance,
    come: v.pipe(v.array(v.strictObject({ color, ficha, de: avance })), v.maxLength(8)),
    por: v.optional(color),
    solo: v.optional(v.picklist(['tiempo', 'ausente', 'unica'])),
  }),
  v.strictObject({ ...comun, tipo: v.literal('salio'), color, apodo: texto(64), sigue: v.optional(v.literal(true)) }),
  v.strictObject({ ...comun, tipo: v.literal('gana'), orden }),
  v.strictObject({ ...comun, tipo: v.literal('partida_detenida') }),
]);
const sucesos = v.pipe(v.array(suceso), v.maxLength(MAX_SUCESOS));

const Vista: v.GenericSchema<unknown, VistaLudo> = v.strictObject({
  ...camposDeSala,
  jugadores,
  opciones,
  partida,
  sucesos,
  hora: numero,
});

/** El estado entero del motor, para seguirlo desde otro navegador. */
export const Guardado: v.GenericSchema<unknown, EstadoLudo> = v.pipe(
  v.strictObject({
    jugadores,
    opciones,
    partida,
    sucesos,
    version: entero,
    privado: v.strictObject({
      siguienteId: entero,
      revisado: v.nullable(numero),
      repuesto: v.optional(v.strictObject({ turno: entero, tope: numero })),
    }),
  }),
  v.check(({ jugadores }) => distintos(jugadores.map((j) => j.color))),
);

const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  jugadores: v.optional(jugadores),
  opciones: v.optional(opciones),
  partida: v.optional(partida),
  /** Solo los nuevos. */
  sucesos: v.optional(sucesos),
  hora: v.optional(numero),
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
    accion: v.picklist(['tirar', 'mover', 'volvi', 'color']),
    motivo: v.picklist(['no_es_tu_turno', 'jugada_invalida', 'color_ocupado', 'en_curso']),
  }),
  EmoteDeOtro,
  Pong,
  Fin,
]);
