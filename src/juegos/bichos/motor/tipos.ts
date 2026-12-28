import type { AccionDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import type { CartaId, Oculta } from './cartas';
import type { SEGUNDOS_DE_TURNO } from './constantes';

export type Segundos = (typeof SEGUNDOS_DE_TURNO)[number];

/**
 * El órgano y lo que tiene encima, en orden: de 1 a 3 cartas.
 * Solo órgano: libre. Con un bicho: infectado. Con una medicina: vacunado. Con dos: inmunizado.
 */
export type Pila = CartaId[];
export interface Puesto {
  id: string;
  cuerpo: Pila[];
}
/** Lo que todos ven de un puesto: su cuerpo y cuántas cartas tiene. */
export interface PuestoPublico extends Puesto {
  cartas: number;
}
export interface Turno {
  id: number;
  jugadorId: string;
  limite: number | null;
}
export interface Partida {
  fase: 'turno' | 'finPartida';
  /** En orden de turno, que es el de entrada a la sala. */
  puestos: Puesto[];
  turno: Turno | null;
  ganadores: string[];
}

export type DatosSuceso =
  | { tipo: 'empieza'; jugadorId: string }
  | { tipo: 'organo'; jugadorId: string; organo: CartaId }
  | { tipo: 'bicho'; jugadorId: string; duenoId: string; organo: CartaId; efecto: 'infecta' | 'quita' | 'destruye' }
  | { tipo: 'medicina'; jugadorId: string; organo: CartaId; efecto: 'vacuna' | 'cura' | 'inmuniza' }
  | { tipo: 'ladron'; jugadorId: string; duenoId: string; organo: CartaId }
  /** `organos[i]` era de `duenos[i]` y ahora es del otro. */
  | { tipo: 'trasplante'; jugadorId: string; duenos: [string, string]; organos: [CartaId, CartaId] }
  | { tipo: 'error'; jugadorId: string; duenoId: string }
  | { tipo: 'contagio'; jugadorId: string; movidos: { duenoId: string; bicho: CartaId; organo: CartaId }[] }
  | { tipo: 'guante'; jugadorId: string }
  | { tipo: 'descarte'; jugadorId: string; cuantas: number }
  | { tipo: 'tiempo'; jugadorId: string }
  | { tipo: 'volteo' }
  | { tipo: 'sin_cartas'; jugadorId: string }
  /** Lleva el apodo porque esa persona ya no está en la lista. */
  | { tipo: 'salio'; jugadorId: string; apodo: string }
  | { tipo: 'gana'; ganadores: string[] }
  | { tipo: 'partida_detenida' };

export type Suceso = DatosSuceso & { id: number };

export interface EstadoBichos {
  /** En orden de entrada a la sala. */
  jugadores: JugadorDeSala[];
  segundos: Segundos;
  partida: Partida | null;
  sucesos: Suceso[];
  /** Sube con cada cambio visible. */
  version: number;
  /** No se difunde. */
  privado: {
    manos: Record<string, Oculta[]>;
    /** Se roba del final. */
    mazo: Oculta[];
    /** La de arriba es la última. */
    descarte: Oculta[];
    siguienteId: number;
    revisado: number | null;
  };
}

/** Los órganos y bichos se nombran por su número de carta, que es único. */
export type Objetivo =
  | { organo: CartaId }
  | { organos: [CartaId, CartaId] }
  | { jugador: string }
  /** Pares [bicho, órgano de destino]. */
  | { reparto: [CartaId, CartaId][] };

export type AccionBichos =
  | { tipo: 'jugar'; turnoId: number; carta: CartaId; objetivo?: Objetivo }
  | { tipo: 'descartar'; turnoId: number; cartas: CartaId[] };

export type Accion = AccionDeSala | (AccionBichos & { jugadorId: string });

export type MotivoNegado = 'no_es_tu_turno' | 'no_tienes_esa_carta' | 'jugada_invalida';
/** Motivos de acciones que solo hace el anfitrión: nunca viajan por la red. */
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'en_curso' | 'no_existe' | 'sin_senal';

export interface Resultado {
  estado: EstadoBichos;
  negado: MotivoNegado | MotivoLocal | null;
}
