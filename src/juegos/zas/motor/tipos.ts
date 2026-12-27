import type { Letra } from './letras';

export interface Jugador {
  id: string;
  apodo: string;
  puntos: number;
  conectado: boolean;
}

export interface Turno {
  id: number;
  jugadorId: string;
  tipo: 'normal' | 'reintento';
  presupuestoMs: number;
  limite: number;
  rechazos: number;
}

export interface Jugada {
  id: number;
  autorId: string;
  palabra: string;
  letra: Letra;
  restanteMs: number;
  rechazos: number;
  ventanaHasta: number;
  estado: 'abierta' | 'aceptada' | 'rechazada';
}

/**
 * Mientras hay votación, el turno y las ventanas están congelados en el instante
 * `votacion.limite - VOTO_MS`. Mientras hay pausa, todo está congelado en `pausaDesde`.
 */
export interface Votacion {
  id: number;
  jugadaId: number;
  limite: number;
  votaron: string[];
}

export type Fase = 'cuenta' | 'turno' | 'cierre' | 'finRonda' | 'finPartida';

export interface Partida {
  fase: Fase;
  ronda: number;
  categoria: string;
  orden: string[];
  vivos: string[];
  cursor: string;
  letras: Record<Letra, number | null>;
  turno: Turno | null;
  pendientes: Turno[];
  jugadas: Jugada[];
  limiteFase: number | null;
  votacion: Votacion | null;
  pausaDesde: number | null;
  /** En `finRonda` es quien ganó la ronda; en `finPartida`, la partida. */
  ganadorId: string | null;
}

export interface Voto {
  jugadorId: string;
  vale: boolean;
}

export type DatosSuceso =
  | { tipo: 'letra_apagada'; letra: Letra; jugadorId: string }
  | { tipo: 'letra_devuelta'; letra: Letra }
  | { tipo: 'eliminado'; jugadorId: string; motivo: 'tiempo' | 'rechazos' | 'expulsado' }
  | { tipo: 'impugnacion'; jugadaId: number; porId: string }
  | { tipo: 'voto'; jugadaId: number; vale: boolean; votos: Voto[] }
  | { tipo: 'recarga' }
  | { tipo: 'gana_ronda'; jugadorId: string | null }
  | { tipo: 'gana_partida'; jugadorId: string }
  | { tipo: 'partida_detenida' };

export type Suceso = DatosSuceso & { id: number };

export interface EstadoJuego {
  /** En orden de entrada a la sala. */
  jugadores: Jugador[];
  partida: Partida | null;
  sucesos: Suceso[];
  /** Sube con cada cambio visible. */
  version: number;
  /** No se difunde. */
  privado: {
    categorias: string[];
    baraja: string[];
    siguienteCarta: number;
    siguienteId: number;
    primeroId: string | null;
    votos: Voto[];
    rechazadas: string[];
    revisado: number | null;
  };
}

export type MotivoNegado =
  | 'no_es_tu_turno'
  | 'vacia'
  | 'muy_larga'
  | 'letra_usada'
  | 'letra_fuera'
  | 'ya_rechazada'
  | 'en_pausa'
  | 'ventana_cerrada'
  | 'voto_en_curso'
  | 'ya_votaste'
  | 'observador';

/** Motivos de acciones que solo hace el anfitrión: nunca viajan por la red. */
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'en_curso' | 'no_existe';

export type Accion =
  | { tipo: 'unir'; jugadorId: string; apodo: string }
  | { tipo: 'conexion'; jugadorId: string; conectado: boolean }
  | { tipo: 'salir'; jugadorId: string }
  | { tipo: 'expulsar'; jugadorId: string }
  | { tipo: 'iniciar' }
  /** Terminar la partida que está en pausa. */
  | { tipo: 'detener' }
  | { tipo: 'jugar'; jugadorId: string; turnoId: number; palabra: string }
  | { tipo: 'impugnar'; jugadorId: string; jugadaId: number }
  | { tipo: 'votar'; jugadorId: string; votoId: number; vale: boolean };

export interface Contexto {
  ahora: number;
  /** Número en [0, 1). */
  azar: () => number;
  /** El juego está detenido: nada vence y los plazos se corren. */
  sinRed?: boolean;
}

export interface Resultado {
  estado: EstadoJuego;
  negado: MotivoNegado | MotivoLocal | null;
}
