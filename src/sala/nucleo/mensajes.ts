// Lo común a los protocolos de todos los juegos. Todo lo que llega por la red se valida antes de usarse.
import * as v from 'valibot';
import { UBICACIONES } from '../ubicacion';
import type { TiposDeJuego } from './juego';

export const MAX_HACIA_ANFITRION = 1_024;
/** El estado más grande de ¡Zas! ocupa unos 16.800 (`tests/tamano.test.ts`). Las reglas repiten este tope. */
export const MAX_HACIA_CLIENTE = 24_576;

export const entero = v.pipe(v.number(), v.safeInteger());
export const numero = v.pipe(v.number(), v.finite());
export const texto = (max: number) => v.pipe(v.string(), v.maxLength(max));
export const id = texto(32);

// --- Cliente a anfitrión ---

/** Solo para distinguir una versión distinta, cuyo `hola` puede tener otra forma. */
export const SaludoSuelto = v.looseObject({ tipo: v.literal('hola'), v: numero });

/** Solo las fotos de Google: cualquier otra dirección avisaría a un tercero de quién está jugando. */
export const Foto = v.pipe(
  v.string(),
  v.maxLength(300),
  v.regex(/^https:\/\/lh3\.googleusercontent\.com\/[\w\-./=]+$/),
);
export const fotoValida = (foto: unknown): string | undefined => (v.is(Foto, foto) ? foto : undefined);

export const camposDeHola = {
  apodo: texto(64),
  foto: v.optional(Foto),
  /** La huella de la clave. */
  clave: v.optional(texto(64)),
};

export const Ping = v.strictObject({ tipo: v.literal('ping'), t: numero });
export const Salir = v.strictObject({ tipo: v.literal('salir') });
export type Ping = v.InferOutput<typeof Ping>;
export type Salir = v.InferOutput<typeof Salir>;

export interface Saludo {
  tipo: 'hola';
  apodo: string;
  foto?: string;
  clave?: string;
  /** Entrar sin asiento. */
  mirar?: true;
}

// --- Anfitrión a cliente ---

export const camposDeSala = {
  codigo: texto(6),
  titulo: texto(120),
  ubicacion: v.picklist(UBICACIONES),
  conClave: v.boolean(),
  enLobby: v.boolean(),
  entradaAbierta: v.boolean(),
  anfitrionId: id,
  fotos: v.record(id, Foto),
  quietoEn: v.nullable(numero),
};

/** Los de cualquier juego; quien admite mirar suma `sin_lugar_para_mirar`. */
export const MOTIVOS_RECHAZO = [
  'version',
  'clave_requerida',
  'clave_incorrecta',
  'clave_bloqueada',
  'entrada_cerrada',
  'sala_llena',
  'apodo_invalido',
  'apodo_usado',
  'muchos_asientos',
] as const;
export type MotivoRechazo = (typeof MOTIVOS_RECHAZO)[number] | 'sin_lugar_para_mirar';

export const motivoFin = v.picklist(['anfitrion_salio', 'abierto_en_otra_pestana', 'expulsado']);
export type MotivoFin = v.InferOutput<typeof motivoFin>;

export const Pong = v.strictObject({ tipo: v.literal('pong'), t: numero, ahora: numero });
export const Fin = v.strictObject({ tipo: v.literal('fin'), motivo: motivoFin });

/** El sobre de todo lo que envía el anfitrión. */
export type DeAnfitrion<T extends TiposDeJuego> =
  | { tipo: 'bienvenida'; jugadorId: string | null; seq: number; estado: T['vista'] }
  | ({ tipo: 'cambio'; seq: number } & T['cambio'])
  | { tipo: 'rechazo'; motivo: T['rechazo']; esperaMs?: number }
  | { tipo: 'negado'; accion: T['accion']['tipo']; motivo: T['negado'] }
  | v.InferOutput<typeof Pong>
  | v.InferOutput<typeof Fin>;

/** Interpreta un texto ajeno: primero el tamaño, después el JSON. */
export function leerJson(entrada: string, maximo: number): unknown {
  if (entrada.length > maximo) return undefined;
  try {
    return JSON.parse(entrada);
  } catch {
    return undefined;
  }
}
