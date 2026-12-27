// Protocolo 201, el de BICHOS. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import type { DatosDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import {
  camposDeHola,
  camposDeSala,
  entero,
  Fin,
  id,
  MOTIVOS_RECHAZO,
  numero,
  Ping,
  Pong,
  Salir,
  texto,
} from '../../../sala/nucleo/mensajes';
import {
  cartaDe,
  CARTAS_EN_MANO,
  MAX_JUGADORES,
  MAX_SUCESOS,
  TOTAL_CARTAS,
  type Carta,
  type CartaId,
  type EstadoBichos,
  type Partida,
  type Pila,
  type PuestoPublico,
  type Segundos,
  type Suceso,
} from '../motor';

export const VERSION = 201;
/** Un órgano por color, contando el multicolor. */
const MAX_ORGANOS = 5;

export interface PartidaPublica {
  fase: Partida['fase'];
  puestos: PuestoPublico[];
  turno: Partida['turno'];
  /** Cuántas quedan. */
  mazo: number;
  descarte: { arriba: CartaId | null; total: number };
  ganadores: string[];
}

/** Lo que recibe un destinatario: de las manos, solo la suya. */
export interface VistaBichos extends DatosDeSala {
  segundos: Segundos;
  jugadores: JugadorDeSala[];
  partida: PartidaPublica | null;
  /** Null para el tablero, para quien mira y para quien espera la siguiente. */
  mano: CartaId[] | null;
  sucesos: Suceso[];
}

const carta = v.custom<CartaId>(
  (x) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < TOTAL_CARTAS,
);
const cartas = (max: number) => v.pipe(v.array(carta), v.maxLength(max));
const par = v.strictTuple([carta, carta]);
const deTipo = (...tipos: Carta['tipo'][]) => v.pipe(carta, v.check((c) => tipos.includes(cartaDe(c).tipo)));
const organo = deTipo('organo');
const medicina = deTipo('medicina');
/** Con otra cosa en un cuerpo, la pantalla de quien la recibe no se puede pintar. */
const pila: v.GenericSchema<unknown, Pila> = v.union([
  v.strictTuple([organo]),
  v.strictTuple([organo, deTipo('bicho', 'medicina')]),
  v.strictTuple([organo, medicina, medicina]),
]);

// --- Cliente a anfitrión ---

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  ...camposDeHola,
  mirar: v.optional(v.literal(true)),
});

const objetivo = v.union([
  v.strictObject({ organo: carta }),
  v.strictObject({ organos: par }),
  v.strictObject({ jugador: id }),
  v.strictObject({ reparto: v.pipe(v.array(par), v.maxLength(MAX_ORGANOS)) }),
]);

export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({ tipo: v.literal('jugar'), turnoId: entero, carta, objetivo: v.optional(objetivo) }),
  v.strictObject({
    tipo: v.literal('descartar'),
    turnoId: entero,
    cartas: v.pipe(
      cartas(CARTAS_EN_MANO),
      v.minLength(1),
      v.check((lista) => new Set(lista).size === lista.length),
    ),
  }),
  Ping,
  Salir,
]);

// --- Anfitrión a cliente ---

const jugadores = v.pipe(
  v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean() })),
  v.maxLength(MAX_JUGADORES),
);
const ids = v.pipe(v.array(id), v.maxLength(MAX_JUGADORES));

const partida = v.strictObject({
  fase: v.picklist(['turno', 'finPartida']),
  puestos: v.pipe(
    v.array(
      v.strictObject({
        id,
        cuerpo: v.pipe(v.array(pila), v.maxLength(MAX_ORGANOS)),
        cartas: entero,
      }),
    ),
    v.maxLength(MAX_JUGADORES),
  ),
  turno: v.nullable(v.strictObject({ id: entero, jugadorId: id, limite: v.nullable(numero) })),
  mazo: entero,
  descarte: v.strictObject({ arriba: v.nullable(carta), total: entero }),
  ganadores: ids,
});

const de = { id: entero, jugadorId: id };
const suceso: v.GenericSchema<unknown, Suceso> = v.variant('tipo', [
  v.strictObject({ ...de, tipo: v.literal('empieza') }),
  v.strictObject({ ...de, tipo: v.literal('organo'), organo }),
  v.strictObject({
    ...de,
    tipo: v.literal('bicho'),
    duenoId: id,
    organo,
    efecto: v.picklist(['infecta', 'quita', 'destruye']),
  }),
  v.strictObject({ ...de, tipo: v.literal('medicina'), organo, efecto: v.picklist(['vacuna', 'cura', 'inmuniza']) }),
  v.strictObject({ ...de, tipo: v.literal('ladron'), duenoId: id, organo }),
  v.strictObject({ ...de, tipo: v.literal('trasplante'), duenos: v.strictTuple([id, id]), organos: v.strictTuple([organo, organo]) }),
  v.strictObject({ ...de, tipo: v.literal('error'), duenoId: id }),
  v.strictObject({
    ...de,
    tipo: v.literal('contagio'),
    movidos: v.pipe(v.array(v.strictObject({ duenoId: id, bicho: deTipo('bicho'), organo })), v.maxLength(MAX_ORGANOS)),
  }),
  v.strictObject({ ...de, tipo: v.literal('guante') }),
  v.strictObject({ ...de, tipo: v.literal('descarte'), cuantas: entero }),
  v.strictObject({ ...de, tipo: v.literal('tiempo') }),
  v.strictObject({ id: entero, tipo: v.literal('volteo') }),
  v.strictObject({ ...de, tipo: v.literal('sin_cartas') }),
  v.strictObject({ ...de, tipo: v.literal('salio'), apodo: texto(64) }),
  v.strictObject({ id: entero, tipo: v.literal('gana'), ganadores: ids }),
  v.strictObject({ id: entero, tipo: v.literal('partida_detenida') }),
]);
const sucesos = v.pipe(v.array(suceso), v.maxLength(MAX_SUCESOS));
const mano = v.nullable(cartas(CARTAS_EN_MANO));

const Vista: v.GenericSchema<unknown, VistaBichos> = v.strictObject({
  ...camposDeSala,
  segundos: v.nullable(v.picklist([30, 60, 90])),
  jugadores,
  partida: v.nullable(partida),
  mano,
  sucesos,
});

/** El estado entero del motor, para seguirlo desde otro navegador. */
export const Guardado: v.GenericSchema<unknown, EstadoBichos> = v.strictObject({
  jugadores,
  segundos: v.nullable(v.picklist([30, 60, 90])),
  partida: v.nullable(
    v.strictObject({
      fase: v.picklist(['turno', 'finPartida']),
      puestos: v.array(v.strictObject({ id, cuerpo: v.pipe(v.array(pila), v.maxLength(MAX_ORGANOS)) })),
      turno: v.nullable(v.strictObject({ id: entero, jugadorId: id, limite: v.nullable(numero) })),
      ganadores: ids,
    }),
  ),
  sucesos,
  version: entero,
  privado: v.strictObject({
    manos: v.record(id, cartas(CARTAS_EN_MANO)),
    mazo: cartas(TOTAL_CARTAS),
    descarte: cartas(TOTAL_CARTAS),
    siguienteId: entero,
    revisado: v.nullable(numero),
  }),
}) as unknown as v.GenericSchema<unknown, EstadoBichos>;

/** Solo lo que cambió desde el envío anterior al mismo destinatario. */
const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  jugadores: v.optional(jugadores),
  /** Entera: es pequeña y partirla ahorraría poco. */
  partida: v.optional(v.nullable(partida)),
  mano: v.optional(mano),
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
    accion: v.picklist(['jugar', 'descartar']),
    motivo: v.picklist(['no_es_tu_turno', 'no_tienes_esa_carta', 'jugada_invalida']),
  }),
  Pong,
  Fin,
]);
