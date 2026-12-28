// Lo que la capa de salas pide a un juego. Aquí no se importa ninguno.
import type * as v from 'valibot';
import type { Relevo } from '../transporte/tipos';
import type { Ubicacion } from '../ubicacion';
import type { DeAnfitrion, Emote, Ping, Saludo, Salir } from './mensajes';

/** Un hueco mayor entre revisiones es una suspensión del anfitrión: los límites se corren. */
export const HUECO_MS = 2_000;
/** Lo que se espera a quien se fue: el anfitrión, o un asiento en la sala de espera. */
export const ESPERA_MS = 600_000;
/** Pasada la espera, lo que la sala sigue guardada desde que el anfitrión se fue. */
export const GUARDAR_MS = 3_600_000;

export interface DatosDeSala {
  codigo: string;
  titulo: string;
  ubicacion: Ubicacion;
  conClave: boolean;
  enLobby: boolean;
  entradaAbierta: boolean;
  anfitrionId: string;
  /** La foto de Google de quien la tenga, por jugador. */
  fotos: Record<string, string>;
  /** Con la partida detenida, el reloj del anfitrión se ve quieto en este instante. */
  quietoEn: number | null;
}

export interface JugadorDeSala {
  id: string;
  apodo: string;
  conectado: boolean;
}

export interface EstadoDeMotor {
  jugadores: readonly JugadorDeSala[];
  /** La fase `finPartida` significa terminada, en todos los juegos. */
  partida: { fase: string } | null;
  version: number;
}

export type AccionDeSala =
  | { tipo: 'unir'; jugadorId: string; apodo: string }
  | { tipo: 'conexion'; jugadorId: string; conectado: boolean }
  | { tipo: 'salir' | 'expulsar'; jugadorId: string }
  | { tipo: 'iniciar' };

/** Quién recibe la vista; null es quien mira y el tablero. */
export type Destino = string | null;

export interface Contexto {
  ahora: number;
  /** Número en [0, 1). */
  azar: () => number;
  /** El anfitrión se quedó sin red: nadie puede jugar hasta que vuelva. */
  sinRed?: boolean;
}

export interface TiposDeJuego {
  estado: EstadoDeMotor;
  vista: object;
  cambio: object;
  /** Lo que juega una persona, sin `jugadorId`. */
  accion: { tipo: string };
  negado: string;
  /** Los motivos de rechazo que su protocolo admite. */
  rechazo: string;
}

export interface JuegoDeSala<T extends TiposDeJuego> {
  readonly version: number;
  readonly maxJugadores: number;
  readonly maxMirando: number;
  /** Conexiones que aún no saludan. Un cupo grande entra casi a la vez y necesita más; por defecto, 6. */
  readonly maxSinAsiento?: number;
  /** Cuántos emotes tiene su lista, hasta 64. Sin esto el juego no los admite. */
  readonly emotes?: number;
  readonly hola: v.GenericSchema<unknown, Saludo>;
  readonly deAsiento: v.GenericSchema<unknown, Saludo | Ping | Salir | Emote | T['accion']>;
  readonly deAnfitrion: v.GenericSchema<unknown, DeAnfitrion<T>>;
  /** El estado entero, para seguirlo desde otro navegador. */
  readonly guardado: v.GenericSchema<unknown, T['estado']>;
  /** Quién puede seguir dirigiendo si el anfitrión se va ahora. */
  relevo(e: T['estado']): Relevo;
  crear(): T['estado'];
  aplicar(
    e: T['estado'],
    a: AccionDeSala | (T['accion'] & { jugadorId: string }),
    c: Contexto,
  ): { estado: T['estado']; negado: T['negado'] | null };
  avanzar(e: T['estado'], c: Contexto): T['estado'];
  vista(e: T['estado'], sala: DatosDeSala, para: Destino): T['vista'];
  /** Null si no hay nada que contar. */
  diferencia(antes: T['vista'], ahora: T['vista']): T['cambio'] | null;
  /** Un cambio vacío es válido. Null si no encaja: hay que pedir la vista entera. */
  aplicarCambio(vista: T['vista'], cambio: T['cambio']): T['vista'] | null;
}
