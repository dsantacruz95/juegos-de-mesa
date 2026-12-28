import type { AccionDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import type { CartaId, Oculta, OpcionesDeMazo } from './cartas';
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
  /** Quién jugó a Viti: hasta que empiece su turno nadie ataca a nadie. */
  tregua: string | null;
  // Lo de abajo es de la expansión: en la básica queda vacío.
  /** La carta que va contra alguien y todavía se puede frenar. */
  aire: EnElAire | null;
  /** Lo que le queda por hacer a quien tiene el turno. */
  paso: Paso | null;
  /** Quiénes pierden su próximo turno. */
  saltados: string[];
  /** Bichos fuera de juego hasta que acabe la partida. */
  fuera: CartaId[];
}

export interface EnElAire {
  carta: CartaId;
  /** Quien la jugó, que sigue teniendo el turno. */
  jugadorId: string;
  objetivo?: Objetivo;
  /** A quiénes toca y tenían cartas: los únicos que podrían frenarla. */
  atacados: string[];
  frenaron: string[];
  limite: number;
}

export type Paso =
  /** La frenaron: hay que jugar la misma carta contra otro. `bichos` es lo que falta colocar de un contagio. */
  | { tipo: 'redirige'; carta: CartaId; protegidos: string[]; quedan: 0 | 1; bichos?: CartaId[] }
  /** Cafecito: cartas que aún se pueden jugar. */
  | { tipo: 'extra'; quedan: 1 | 2 }
  /** Tras ver las cartas de otro, se puede jugar una. */
  | { tipo: 'trueque' };

export type DatosSuceso =
  | { tipo: 'empieza'; jugadorId: string }
  | { tipo: 'organo'; jugadorId: string; organo: CartaId }
  | { tipo: 'bicho'; jugadorId: string; duenoId: string; organo: CartaId; efecto: 'infecta' | 'quita' | 'destruye'; fuerte?: true }
  | { tipo: 'medicina'; jugadorId: string; organo: CartaId; efecto: 'vacuna' | 'cura' | 'inmuniza'; fuerte?: true }
  | { tipo: 'ladron'; jugadorId: string; duenoId: string; organo: CartaId }
  /** `organos[i]` era de `duenos[i]` y ahora es del otro. */
  | { tipo: 'trasplante'; jugadorId: string; duenos: [string, string]; organos: [CartaId, CartaId] }
  | { tipo: 'error'; jugadorId: string; duenoId: string }
  | { tipo: 'contagio'; jugadorId: string; movidos: { duenoId: string; bicho: CartaId; organo: CartaId }[] }
  | { tipo: 'guante'; jugadorId: string }
  /** `organo` es el que quedó sin bicho; null si no tenía ninguno. */
  | { tipo: 'viti'; jugadorId: string; organo: CartaId | null }
  /** `carta` es la que se frenó. */
  | { tipo: 'burbuja'; jugadorId: string; carta: CartaId }
  | { tipo: 'frasco'; jugadorId: string; organo: CartaId; bicho: CartaId }
  | { tipo: 'cafecito'; jugadorId: string }
  /** Cambiaron sus manos enteras. */
  | { tipo: 'trueque'; jugadorId: string; duenoId: string }
  /** La carta fue al descarte sin hacer nada. */
  | { tipo: 'sin_efecto'; jugadorId: string; carta: CartaId }
  | { tipo: 'descarte'; jugadorId: string; cuantas: number }
  /** `sinDescarte`: se le acabó a mitad de una jugada de varios pasos. */
  | { tipo: 'tiempo'; jugadorId: string; sinDescarte?: true }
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
  mazoCon: OpcionesDeMazo;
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
  | { tipo: 'descartar'; turnoId: number; cartas: CartaId[] }
  /** Usar una Burbuja contra la carta en el aire. */
  | { tipo: 'frenar'; turnoId: number }
  /** No jugar más en un Cafecito o tras ver las cartas de otro. */
  | { tipo: 'terminar'; turnoId: number };

export type Accion = AccionDeSala | (AccionBichos & { jugadorId: string });

export type MotivoNegado = 'no_es_tu_turno' | 'no_tienes_esa_carta' | 'jugada_invalida';
/** Motivos de acciones que solo hace el anfitrión: nunca viajan por la red. */
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'en_curso' | 'no_existe' | 'sin_senal';

export interface Resultado {
  estado: EstadoBichos;
  negado: MotivoNegado | MotivoLocal | null;
}
