// Protocolo 302, el de Ocho locos. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import type { DatosDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import {
  camposDeHola,
  camposDeSala,
  Emote,
  EmoteDeOtro,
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
  COLORES,
  DESCARTE_A_LA_VISTA,
  MAX_CASTIGO,
  MAX_JUGADORES,
  MAX_SUCESOS,
  TOTAL_CARTAS,
  type CartaId,
  type EstadoOcho,
  type Opciones,
  type Partida,
  type Suceso,
} from '../motor';

export const VERSION = 302;
/** Cuántas caras y frases hay en la lista de emotes del juego. */
export const EMOTES = 22;

export interface PartidaPublica extends Omit<Partida, 'puestos'> {
  puestos: { id: string; cartas: number }[];
  /** Cuántas quedan. */
  mazo: number;
  /** Las de encima, con la última arriba. */
  descarte: { arriba: CartaId[]; total: number };
  /** Las manos que quedaron, solo al terminar. */
  manos: Record<string, CartaId[]> | null;
}

/** Lo que recibe un destinatario: de las manos, solo la suya. */
export interface VistaOcho extends DatosDeSala {
  opciones: Opciones;
  jugadores: JugadorDeSala[];
  partida: PartidaPublica | null;
  marcador: Record<string, number>;
  /** Null para el tablero, para quien mira y para quien espera la siguiente. */
  mano: CartaId[] | null;
  /** Solo para quien robó y decide. */
  robada: CartaId | null;
  /** Solo de uno mismo: ya gritó con esta última carta. */
  grite: boolean;
  sucesos: Suceso[];
}

const carta = v.custom<CartaId>(
  (x) => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < TOTAL_CARTAS,
);
const cartas = (max: number) => v.pipe(v.array(carta), v.maxLength(max));
const color = v.picklist(COLORES);
const cuenta = v.pipe(entero, v.minValue(0), v.maxValue(TOTAL_CARTAS));
const castigo = v.pipe(entero, v.minValue(0), v.maxValue(MAX_CASTIGO));

// --- Cliente a anfitrión ---

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  ...camposDeHola,
  mirar: v.optional(v.literal(true)),
});

/** Sin `mezclar`: eso solo lo hace quien dirige, en su propia pantalla. */
export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({
    tipo: v.literal('jugar'),
    turnoId: entero,
    carta,
    color: v.optional(color),
    ultima: v.optional(v.literal(true)),
  }),
  v.strictObject({ tipo: v.literal('robar'), turnoId: entero }),
  v.strictObject({ tipo: v.literal('pasar'), turnoId: entero }),
  v.strictObject({ tipo: v.literal('gritar'), ventanaId: entero }),
  v.strictObject({ tipo: v.literal('acusar'), ventanaId: entero }),
  Emote,
  Ping,
  Salir,
]);

// --- Anfitrión a cliente ---

const jugadores = v.pipe(
  v.array(v.strictObject({ id, apodo: texto(64), conectado: v.boolean() })),
  v.maxLength(MAX_JUGADORES),
);
const ids = v.pipe(v.array(id), v.maxLength(MAX_JUGADORES));
const opciones = v.strictObject({
  parejas: v.boolean(),
  acumular: v.boolean(),
  hastaQueSalga: v.boolean(),
  segundos: v.nullable(v.picklist([20, 30, 60])),
});
const marcador = v.record(id, entero);
const manos = v.record(id, cartas(TOTAL_CARTAS));

/** Lo de la partida que es igual en la vista y en la copia: todo está a la vista. */
const enLaMesa = {
  fase: v.picklist(['turno', 'finPartida']),
  turno: v.nullable(v.strictObject({ id: entero, jugadorId: id, limite: v.nullable(numero), robo: v.boolean() })),
  sentido: v.picklist([1, -1]),
  color,
  castigo,
  ventanas: v.pipe(
    v.array(v.strictObject({ id: entero, jugadorId: id, minimo: numero, volvio: v.boolean(), acusaron: ids })),
    v.maxLength(MAX_JUGADORES),
  ),
  ganadores: ids,
};

const partida = v.strictObject({
  ...enLaMesa,
  puestos: v.pipe(v.array(v.strictObject({ id, cartas: cuenta })), v.maxLength(MAX_JUGADORES)),
  mazo: cuenta,
  // Con partida siempre hay una carta arriba: la pantalla y el motor cuentan con ella.
  descarte: v.strictObject({ arriba: v.pipe(cartas(DESCARTE_A_LA_VISTA), v.minLength(1)), total: cuenta }),
  manos: v.nullable(manos),
});

const de = { id: entero, jugadorId: id };
const acusacion = { ...de, acusadoId: id, cuantas: cuenta };
const suceso: v.GenericSchema<unknown, Suceso> = v.variant('tipo', [
  v.strictObject({ ...de, tipo: v.literal('empieza') }),
  v.strictObject({ ...de, tipo: v.literal('juega'), carta, color, castigo: v.optional(castigo), quedan: cuenta }),
  v.strictObject({ ...de, tipo: v.literal('salta') }),
  v.strictObject({ id: entero, tipo: v.literal('vuelta'), sentido: v.picklist([1, -1]) }),
  v.strictObject({ ...de, tipo: v.literal('roba'), cuantas: cuenta, porque: v.picklist(['turno', 'castigo', 'tiempo']) }),
  v.strictObject({ ...de, tipo: v.literal('pasa') }),
  v.strictObject({ id: entero, tipo: v.literal('baraja') }),
  v.strictObject({ ...de, tipo: v.literal('grito') }),
  v.strictObject({ ...acusacion, tipo: v.literal('pillado') }),
  v.strictObject({ ...acusacion, tipo: v.literal('acusa_mal') }),
  v.strictObject({ ...de, tipo: v.literal('salio'), apodo: texto(64) }),
  v.strictObject({ id: entero, tipo: v.literal('gana'), ganadores: ids, por: v.picklist(['sin_cartas', 'menos_cartas']) }),
  v.strictObject({ id: entero, tipo: v.literal('partida_detenida') }),
]);
const sucesos = v.pipe(v.array(suceso), v.maxLength(MAX_SUCESOS));
const mano = v.nullable(cartas(TOTAL_CARTAS));
const robada = v.nullable(carta);

const Vista: v.GenericSchema<unknown, VistaOcho> = v.strictObject({
  ...camposDeSala,
  opciones,
  jugadores,
  partida: v.nullable(partida),
  marcador,
  mano,
  robada,
  grite: v.boolean(),
  sucesos,
});

/** El estado entero del motor, para seguirlo desde otro navegador. */
export const Guardado: v.GenericSchema<unknown, EstadoOcho> = v.pipe(v.strictObject({
  jugadores,
  opciones,
  partida: v.nullable(v.strictObject({ ...enLaMesa, puestos: ids })),
  marcador,
  sucesos,
  version: entero,
  privado: v.strictObject({
    manos,
    mazo: cartas(TOTAL_CARTAS),
    descarte: cartas(TOTAL_CARTAS),
    robada,
    gritaron: v.pipe(v.array(entero), v.maxLength(MAX_JUGADORES)),
    sinRobar: entero,
    siguienteId: entero,
    revisado: v.nullable(numero),
  }),
}), v.check((e) => !e.partida || e.privado.descarte.length > 0)) as unknown as v.GenericSchema<unknown, EstadoOcho>;

/** Solo lo que cambió desde el envío anterior al mismo destinatario. */
const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  jugadores: v.optional(jugadores),
  /** Entera: es pequeña y partirla ahorraría poco. */
  partida: v.optional(v.nullable(partida)),
  marcador: v.optional(marcador),
  mano: v.optional(mano),
  robada: v.optional(robada),
  grite: v.optional(v.boolean()),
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
    accion: v.picklist(['jugar', 'robar', 'pasar', 'gritar', 'acusar']),
    motivo: v.picklist(['no_es_tu_turno', 'no_tienes_esa_carta', 'jugada_invalida', 'espera', 'tarde']),
  }),
  EmoteDeOtro,
  Pong,
  Fin,
]);
