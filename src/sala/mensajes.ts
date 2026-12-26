// Protocolo v2. Todo lo que llega por la red se valida aquí antes de usarse.
import * as v from 'valibot';
import { LETRAS, type Jugada, type Jugador, type Letra, type Partida, type Suceso, type Turno } from '../juegos/zas/motor';
import { UBICACIONES, type Ubicacion } from './ubicacion';

export const VERSION = 2;
export const MAX_HACIA_ANFITRION = 1_024;
/** El estado más grande ocupa unos 16.800 (`tests/tamano.test.ts`). Las reglas repiten este tope. */
export const MAX_HACIA_CLIENTE = 24_576;

export interface EstadoPublico {
  codigo: string;
  titulo: string;
  ubicacion: Ubicacion;
  conClave: boolean;
  enLobby: boolean;
  entradaAbierta: boolean;
  anfitrionId: string;
  jugadores: Jugador[];
  partida: Partida | null;
  sucesos: Suceso[];
}

const entero = v.pipe(v.number(), v.safeInteger());
const numero = v.pipe(v.number(), v.finite());
const texto = (max: number) => v.pipe(v.string(), v.maxLength(max));
const id = texto(32);
const letra = v.picklist(LETRAS);

// --- Cliente a anfitrión ---

/** Solo para distinguir una versión distinta, cuyo `hola` puede tener otra forma. */
export const SaludoSuelto = v.looseObject({ tipo: v.literal('hola'), v: numero });

export const Hola = v.strictObject({
  tipo: v.literal('hola'),
  v: v.literal(VERSION),
  apodo: texto(64),
  secreto: v.pipe(v.string(), v.regex(/^[0-9a-f]{32}$/)),
  clave: v.optional(texto(64)),
});

export const MensajeDeAsiento = v.variant('tipo', [
  Hola,
  v.strictObject({ tipo: v.literal('jugar'), turnoId: entero, palabra: texto(200) }),
  v.strictObject({ tipo: v.literal('impugnar'), jugadaId: entero }),
  v.strictObject({ tipo: v.literal('votar'), votoId: entero, vale: v.boolean() }),
  v.strictObject({ tipo: v.literal('ping'), t: numero }),
  v.strictObject({ tipo: v.literal('salir') }),
]);

export type MensajeCliente = v.InferOutput<typeof MensajeDeAsiento>;

// --- Anfitrión a cliente ---

const turno: v.GenericSchema<Turno> = v.strictObject({
  id: entero,
  jugadorId: id,
  tipo: v.picklist(['normal', 'reintento']),
  presupuestoMs: numero,
  limite: numero,
  rechazos: entero,
});

const jugada: v.GenericSchema<Jugada> = v.strictObject({
  id: entero,
  autorId: id,
  palabra: texto(80),
  letra,
  restanteMs: numero,
  rechazos: entero,
  ventanaHasta: numero,
  estado: v.picklist(['abierta', 'aceptada', 'rechazada']),
});

const letras = v.strictObject(
  Object.fromEntries(LETRAS.map((l) => [l, v.nullable(entero)])),
) as unknown as v.GenericSchema<Record<Letra, number | null>>;

const camposDePartida = {
  fase: v.picklist(['cuenta', 'turno', 'cierre', 'finRonda', 'finPartida']),
  ronda: entero,
  categoria: texto(80),
  orden: v.array(id),
  vivos: v.array(id),
  cursor: id,
  turno: v.nullable(turno),
  pendientes: v.array(turno),
  limiteFase: v.nullable(numero),
  votacion: v.nullable(
    v.strictObject({ id: entero, jugadaId: entero, limite: numero, votaron: v.array(id) }),
  ),
  pausaDesde: v.nullable(numero),
  ganadorId: v.nullable(id),
};

const partida: v.GenericSchema<Partida> = v.strictObject({ ...camposDePartida, letras, jugadas: v.array(jugada) });

const suceso: v.GenericSchema<Suceso> = v.variant('tipo', [
  v.strictObject({ id: entero, tipo: v.literal('letra_apagada'), letra, jugadorId: id }),
  v.strictObject({ id: entero, tipo: v.literal('letra_devuelta'), letra }),
  v.strictObject({
    id: entero,
    tipo: v.literal('eliminado'),
    jugadorId: id,
    motivo: v.picklist(['tiempo', 'rechazos', 'expulsado']),
  }),
  v.strictObject({ id: entero, tipo: v.literal('impugnacion'), jugadaId: entero, porId: id }),
  v.strictObject({
    id: entero,
    tipo: v.literal('voto'),
    jugadaId: entero,
    vale: v.boolean(),
    votos: v.array(v.strictObject({ jugadorId: id, vale: v.boolean() })),
  }),
  v.strictObject({ id: entero, tipo: v.literal('recarga') }),
  v.strictObject({ id: entero, tipo: v.literal('gana_ronda'), jugadorId: v.nullable(id) }),
  v.strictObject({ id: entero, tipo: v.literal('gana_partida'), jugadorId: id }),
  v.strictObject({ id: entero, tipo: v.literal('partida_detenida') }),
]);

const camposDeSala = {
  codigo: texto(6),
  titulo: texto(120),
  ubicacion: v.picklist(UBICACIONES),
  conClave: v.boolean(),
  enLobby: v.boolean(),
  entradaAbierta: v.boolean(),
  anfitrionId: id,
};

const jugadores = v.array(v.strictObject({ id, apodo: texto(64), puntos: entero, conectado: v.boolean() }));

export const EstadoPublicoEsquema: v.GenericSchema<EstadoPublico> = v.strictObject({
  ...camposDeSala,
  jugadores,
  partida: v.nullable(partida),
  sucesos: v.array(suceso),
});

/** Solo lo que cambió desde el envío anterior. */
const cambio = {
  sala: v.optional(v.strictObject(camposDeSala)),
  jugadores: v.optional(jugadores),
  /** Sin letras ni jugadas, que viajan aparte. */
  partida: v.optional(v.nullable(v.strictObject(camposDePartida))),
  letras: v.optional(letras),
  /** Las nuevas o modificadas. */
  jugadas: v.optional(v.array(jugada)),
  /** Las que quedan, solo si se quitó alguna. */
  idsJugadas: v.optional(v.array(entero)),
  sucesos: v.optional(v.array(suceso)),
};

const Cambio = v.strictObject(cambio);
export type Cambio = v.InferOutput<typeof Cambio>;

const motivoRechazo = v.picklist([
  'version',
  'clave_requerida',
  'clave_incorrecta',
  'clave_bloqueada',
  'entrada_cerrada',
  'sala_llena',
  'apodo_invalido',
  'apodo_usado',
  'muchos_asientos',
]);

const motivoNegado = v.picklist([
  'no_es_tu_turno',
  'vacia',
  'muy_larga',
  'letra_usada',
  'letra_fuera',
  'ya_rechazada',
  'en_pausa',
  'ventana_cerrada',
  'voto_en_curso',
  'ya_votaste',
  'observador',
]);

const motivoFin = v.picklist(['anfitrion_salio', 'abierto_en_otra_pestana', 'expulsado']);

export const MensajeAnfitrion = v.variant('tipo', [
  v.strictObject({ tipo: v.literal('bienvenida'), jugadorId: id, seq: entero, estado: EstadoPublicoEsquema }),
  v.strictObject({ tipo: v.literal('rechazo'), motivo: motivoRechazo, esperaMs: v.optional(numero) }),
  v.strictObject({ tipo: v.literal('cambio'), seq: entero, ...cambio }),
  v.strictObject({ tipo: v.literal('negado'), accion: v.picklist(['jugar', 'impugnar', 'votar']), motivo: motivoNegado }),
  v.strictObject({ tipo: v.literal('pong'), t: numero, ahora: numero }),
  v.strictObject({ tipo: v.literal('fin'), motivo: motivoFin }),
]);

export type MensajeServidor = v.InferOutput<typeof MensajeAnfitrion>;
export type MotivoRechazo = v.InferOutput<typeof motivoRechazo>;
export type MotivoFin = v.InferOutput<typeof motivoFin>;
export type AccionNegada = 'jugar' | 'impugnar' | 'votar';

/** Interpreta un texto ajeno: primero el tamaño, después el JSON. */
export function leerJson(entrada: string, maximo: number): unknown {
  if (entrada.length > maximo) return undefined;
  try {
    return JSON.parse(entrada);
  } catch {
    return undefined;
  }
}
