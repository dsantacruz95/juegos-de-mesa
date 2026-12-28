import type { AccionDeSala, JugadorDeSala } from '../../../sala/nucleo/juego';
import type { Objetivo } from './figuras';

export interface Cartilla {
  /** Su número de orden en la sala. */
  id: number;
  numeros: number[];
  /** Se dio en lugar de otra porque el cambio de figura las hacía coincidir. */
  reemplazo: boolean;
}

/** Tocar un número que no ha salido. */
export interface Castigo {
  /** Errores en esta partida. */
  errores: number;
  numero: number;
  hasta: number;
}

/** Vuelve a cantar cuando salga otra bolilla; si no quedan, desde `hasta`. */
export interface Rechazo {
  van: number;
  hasta: number | null;
}

/** Lo de cada persona con cartilla. */
export interface Puesto {
  cartilla: Cartilla;
  /** Un bit por casilla. No dice en qué orden se marcó. */
  marcas: number;
  castigo: Castigo | null;
  rechazo: Rechazo | null;
}

export interface Canto {
  id: number;
  jugadorId: string;
}

export interface Ganador {
  jugadorId: string;
  /** Por si ya no está en la sala. */
  apodo: string;
  numeros: number[];
  /** La figura con la que ganó: el objetivo puede cambiar antes de la siguiente. */
  casillas: number;
}

export interface Partida {
  id: number;
  fase: 'jugando' | 'finPartida';
  /** Por orden de llegada. */
  cantos: Canto[];
  /** Null mientras se juega y si terminó sin ganador. */
  ganador: Ganador | null;
}

/** Nunca llevan números: los últimos se envían también a quien llega tarde. */
export type DatosSuceso =
  | { tipo: 'empieza' }
  | { tipo: 'canta' | 'rechazado' | 'gana'; jugadorId: string }
  | { tipo: 'sin_ganador' }
  | { tipo: 'objetivo' }
  | { tipo: 'salio'; apodo: string }
  | { tipo: 'partida_detenida' };
export type Suceso = DatosSuceso & { id: number };

/** JSON puro: la sala se guarda y se retoma con `JSON.stringify`. Todo instante es un límite que se puede correr. */
export interface EstadoBingo {
  /** En orden de entrada. Con la partida en curso, los que llegan esperan sin puesto. */
  jugadores: JugadorDeSala[];
  objetivo: Objetivo;
  partida: Partida | null;
  sucesos: Suceso[];
  version: number;
  /** No se difunde. */
  privado: {
    puestos: Record<string, Puesto>;
    /** Las bolillas en el orden en que salieron. Solo la última es pública. */
    salidas: number[];
    /** Desde cuándo se puede sacar otra. */
    sacarDesde: number;
    /** Desde cuándo puede cada quien volver a cambiar su cartilla. */
    cambiarDesde: Record<string, number>;
    /** Las claves de las últimas cartillas, también las descartadas. No se modifica en sitio. */
    entregadas: readonly string[];
    siguienteCartilla: number;
    siguienteId: number;
    revisado: number | null;
  };
}

/** Lo que puede llegar por la red. */
export type AccionDeJugador =
  | { tipo: 'marcar'; partida: number; numero: number }
  | { tipo: 'cantar'; partida: number }
  | { tipo: 'cambiar'; cartilla: number };

/** Solo desde la pestaña que dirige: el protocolo no las admite. */
export type AccionDeCantador =
  /** `van`: cuántas habían salido al tocar. */
  | { tipo: 'sacar'; partida: number; van: number }
  | { tipo: 'aceptar' | 'rechazar'; canto: number }
  | { tipo: 'terminar'; partida: number }
  | { tipo: 'objetivo'; objetivo: Objetivo };

export type AccionBingo = AccionDeJugador | AccionDeCantador;
export type Accion = AccionDeSala | (AccionBingo & { jugadorId: string });

export type MotivoNegado = 'a_destiempo' | 'no_juegas' | 'castigado' | 'incompleto' | 'rechazado' | 'en_curso' | 'muy_pronto';
/** Los de acciones que solo hace el anfitrión: nunca viajan. */
export type MotivoLocal =
  | 'sala_llena'
  | 'faltan_jugadores'
  | 'no_existe'
  | 'sin_red'
  | 'hay_bingo'
  | 'sin_bolillas'
  | 'quedan_bolillas'
  | 'figura_invalida';

export interface Resultado {
  estado: EstadoBingo;
  negado: MotivoNegado | MotivoLocal | null;
}
