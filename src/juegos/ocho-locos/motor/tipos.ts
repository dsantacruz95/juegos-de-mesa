import type { AccionDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import type { CartaId, Color, Oculta } from './cartas';
import type { SEGUNDOS_DE_TURNO } from './constantes';

export type Segundos = (typeof SEGUNDOS_DE_TURNO)[number];

/** Se eligen al crear la sala y no cambian. */
export interface Opciones {
  parejas: boolean;
  /** Responder a un +2 o +4 sumando otro. */
  acumular: boolean;
  /** Robar hasta que salga una que sirva, en vez de una sola. */
  hastaQueSalga: boolean;
  segundos: Segundos;
}
export const OPCIONES_POR_DEFECTO: Opciones = { parejas: false, acumular: true, hastaQueSalga: false, segundos: 30 };

export interface Turno {
  id: number;
  jugadorId: string;
  /** Con el margen de la animación ya sumado; null sin límite. */
  limite: number | null;
  /** Ya robó y decide si juega esa carta o pasa. */
  robo: boolean;
}

/**
 * Alguien quedó con una carta y se le puede acusar. Es igual haya gritado o no: quién gritó está en `privado`.
 * Se cierra cuando le volvió el turno y ya pasó `minimo`, o al dejar de tener una carta.
 */
export interface Ventana {
  id: number;
  jugadorId: string;
  minimo: number;
  /** Ya empezó otro turno suyo. */
  volvio: boolean;
  /** Quienes ya lo acusaron, sin acertar. */
  acusaron: string[];
}

export interface Partida {
  fase: 'turno' | 'finPartida';
  /** Asientos en el orden de las agujas. En parejas, el compañero de `i` es `i + n / 2`. */
  puestos: string[];
  turno: Turno | null;
  /** 1, en el orden de `puestos`. */
  sentido: 1 | -1;
  /** El vigente: el de la carta de arriba o el elegido con un 8 loco. */
  color: Color;
  /** Cartas que debe robar quien tiene el turno; 0 sin castigo. */
  castigo: number;
  ventanas: Ventana[];
  ganadores: string[];
}

export type DatosSuceso =
  /** Se repartió; esa persona empieza. */
  | { tipo: 'empieza'; jugadorId: string }
  /** `color`: el vigente después. `castigo`: el total acumulado, si la carta suma. `quedan`: las de su mano. */
  | { tipo: 'juega'; jugadorId: string; carta: CartaId; color: Color; castigo?: number; quedan: number }
  /** Pierde el turno, por una salta o por una vuelta entre dos. */
  | { tipo: 'salta'; jugadorId: string }
  | { tipo: 'vuelta'; sentido: 1 | -1 }
  /** Nunca dice qué cartas. `cuantas` puede ser 0 si no quedaba ninguna. */
  | { tipo: 'roba'; jugadorId: string; cuantas: number; porque: 'turno' | 'castigo' | 'tiempo' }
  | { tipo: 'pasa'; jugadorId: string }
  | { tipo: 'baraja' }
  | { tipo: 'grito'; jugadorId: string }
  /** `jugadorId` acusó; robó `acusadoId`. */
  | { tipo: 'pillado'; jugadorId: string; acusadoId: string; cuantas: number }
  /** `jugadorId` acusó a quien sí había gritado, y robó. */
  | { tipo: 'acusa_mal'; jugadorId: string; acusadoId: string; cuantas: number }
  /** Lleva el apodo porque esa persona ya no está en la lista. */
  | { tipo: 'salio'; jugadorId: string; apodo: string }
  | { tipo: 'gana'; ganadores: string[]; por: 'sin_cartas' | 'menos_cartas' }
  | { tipo: 'partida_detenida' };

export type Suceso = DatosSuceso & { id: number };

export interface EstadoOcho {
  /** En orden de entrada; en parejas se forman de dos en dos y «Mezclar parejas» lo cambia. */
  jugadores: JugadorDeSala[];
  opciones: Opciones;
  partida: Partida | null;
  /** Partidas ganadas en esta sala, por jugador. */
  marcador: Record<string, number>;
  sucesos: Suceso[];
  /** Sube con cada cambio visible. */
  version: number;
  /** No se difunde. */
  privado: {
    manos: Record<string, Oculta[]>;
    /** Se roba del final. */
    mazo: Oculta[];
    /** La de arriba es la última. */
    descarte: CartaId[];
    /** La que acaba de robar quien decide: la única que puede jugar. */
    robada: Oculta | null;
    /** Las ventanas de quienes ya gritaron. */
    gritaron: number[];
    /** Turnos seguidos en que no había nada que robar. */
    sinRobar: number;
    siguienteId: number;
    revisado: number | null;
  };
}

export type AccionOcho =
  /** `color`, obligatorio con un 8 loco. `ultima`: llevaba «¡Última!» encendido; solo vale si le queda una. */
  | { tipo: 'jugar'; turnoId: number; carta: CartaId; color?: Color; ultima?: true }
  /** Con castigo pendiente, roba el total y pierde el turno. */
  | { tipo: 'robar'; turnoId: number }
  /** Solo después de robar. */
  | { tipo: 'pasar'; turnoId: number }
  /** Tarde, con la carta ya jugada. */
  | { tipo: 'gritar'; ventanaId: number }
  | { tipo: 'acusar'; ventanaId: number }
  /** Solo quien dirige: no está en lo que la red admite. */
  | { tipo: 'mezclar' };

export type Accion = AccionDeSala | (AccionOcho & { jugadorId: string });

export type MotivoNegado =
  | 'no_es_tu_turno'
  | 'no_tienes_esa_carta'
  | 'jugada_invalida'
  /** Su última carta espera a que se cumpla el mínimo para acusarlo. */
  | 'espera'
  /** La ventana ya se cerró. No dice por qué. */
  | 'tarde';
/** Motivos de acciones que solo hace el anfitrión: nunca viajan por la red. */
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'en_curso' | 'no_existe' | 'sin_senal';

export interface Resultado {
  estado: EstadoOcho;
  negado: MotivoNegado | MotivoLocal | null;
}
