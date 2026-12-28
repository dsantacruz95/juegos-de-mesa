// Protocolo 202, el de BICHOS. Todo lo que llega por la red se valida aquí antes de usarse.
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
  cartaDe,
  CARTAS_EN_MANO,
  MAX_JUGADORES,
  MAX_SUCESOS,
  TOTAL_CARTAS,
  type Carta,
  type CartaId,
  type EstadoBichos,
  type OpcionesDeMazo,
  type Partida,
  type Pila,
  type PuestoPublico,
  type Segundos,
  type Suceso,
} from '../motor';

export const VERSION = 202;
/** Cuántas caras y frases hay en `ui/listaDeEmotes.ts`. */
export const EMOTES = 22;
/** Un órgano por color, contando el multicolor y el Riñón robot. */
const MAX_ORGANOS = 6;

export interface PartidaPublica {
  fase: Partida['fase'];
  puestos: PuestoPublico[];
  turno: Partida['turno'];
  tregua: Partida['tregua'];
  aire: Partida['aire'];
  paso: Partida['paso'];
  saltados: string[];
  /** Bichos que salieron del juego. */
  fuera: CartaId[];
  /** Cuántas quedan. */
  mazo: number;
  descarte: { arriba: CartaId | null; total: number };
  ganadores: string[];
}

/** Lo que recibe un destinatario: de las manos, solo la suya. */
export interface VistaBichos extends DatosDeSala {
  segundos: Segundos;
  mazoCon: OpcionesDeMazo;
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
  v.strictObject({ tipo: v.literal('frenar'), turnoId: entero }),
  v.strictObject({ tipo: v.literal('terminar'), turnoId: entero }),
  v.strictObject({
    tipo: v.literal('descartar'),
    turnoId: entero,
    cartas: v.pipe(
      cartas(CARTAS_EN_MANO),
      v.minLength(1),
      v.check((lista) => new Set(lista).size === lista.length),
    ),
  }),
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
const mazoCon = v.strictObject({ expansion: v.boolean(), viti: v.boolean() });

const aire = v.nullable(
  v.strictObject({
    carta,
    jugadorId: id,
    objetivo: v.optional(objetivo),
    atacados: ids,
    frenaron: ids,
    limite: numero,
  }),
);
const paso = v.nullable(
  v.variant('tipo', [
    v.strictObject({
      tipo: v.literal('redirige'),
      carta,
      protegidos: ids,
      quedan: v.picklist([0, 1]),
      bichos: v.optional(cartas(MAX_ORGANOS)),
    }),
    v.strictObject({ tipo: v.literal('extra'), quedan: v.picklist([1, 2]) }),
    v.strictObject({ tipo: v.literal('trueque') }),
  ]),
);
/** Lo de la expansión, igual en la vista y en la copia: todo está a la vista. */
const deLaExpansion = { aire, paso, saltados: ids, fuera: cartas(TOTAL_CARTAS) };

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
  tregua: v.nullable(id),
  ...deLaExpansion,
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
    fuerte: v.optional(v.literal(true)),
  }),
  v.strictObject({
    ...de,
    tipo: v.literal('medicina'),
    organo,
    efecto: v.picklist(['vacuna', 'cura', 'inmuniza']),
    fuerte: v.optional(v.literal(true)),
  }),
  v.strictObject({ ...de, tipo: v.literal('burbuja'), carta }),
  v.strictObject({ ...de, tipo: v.literal('frasco'), organo, bicho: deTipo('bicho') }),
  v.strictObject({ ...de, tipo: v.literal('cafecito') }),
  v.strictObject({ ...de, tipo: v.literal('trueque'), duenoId: id }),
  v.strictObject({ ...de, tipo: v.literal('sin_efecto'), carta }),
  v.strictObject({ ...de, tipo: v.literal('ladron'), duenoId: id, organo }),
  v.strictObject({ ...de, tipo: v.literal('trasplante'), duenos: v.strictTuple([id, id]), organos: v.strictTuple([organo, organo]) }),
  v.strictObject({ ...de, tipo: v.literal('error'), duenoId: id }),
  v.strictObject({
    ...de,
    tipo: v.literal('contagio'),
    movidos: v.pipe(v.array(v.strictObject({ duenoId: id, bicho: deTipo('bicho'), organo })), v.maxLength(MAX_ORGANOS)),
  }),
  v.strictObject({ ...de, tipo: v.literal('guante') }),
  v.strictObject({ ...de, tipo: v.literal('viti'), organo: v.nullable(organo) }),
  v.strictObject({ ...de, tipo: v.literal('descarte'), cuantas: entero }),
  v.strictObject({ ...de, tipo: v.literal('tiempo'), sinDescarte: v.optional(v.literal(true)) }),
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
  mazoCon,
  jugadores,
  partida: v.nullable(partida),
  mano,
  sucesos,
});

/** El estado entero del motor, para seguirlo desde otro navegador. */
export const Guardado: v.GenericSchema<unknown, EstadoBichos> = v.strictObject({
  jugadores,
  segundos: v.nullable(v.picklist([30, 60, 90])),
  mazoCon,
  partida: v.nullable(
    v.strictObject({
      fase: v.picklist(['turno', 'finPartida']),
      puestos: v.array(v.strictObject({ id, cuerpo: v.pipe(v.array(pila), v.maxLength(MAX_ORGANOS)) })),
      turno: v.nullable(v.strictObject({ id: entero, jugadorId: id, limite: v.nullable(numero) })),
      ganadores: ids,
      tregua: v.nullable(id),
      ...deLaExpansion,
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
    accion: v.picklist(['jugar', 'descartar', 'frenar', 'terminar']),
    motivo: v.picklist(['no_es_tu_turno', 'no_tienes_esa_carta', 'jugada_invalida']),
  }),
  EmoteDeOtro,
  Pong,
  Fin,
]);
