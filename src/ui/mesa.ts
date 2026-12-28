// Lo que las pantallas de sala piden a un juego, igual para quien creó la sala y para quien entró.
import type { ReactElement } from 'react';
import type { DatosDeSala, JugadorDeSala, TiposDeJuego } from '../sala/nucleo/juego';

export type VistaDeJuego = DatosDeSala & {
  jugadores: readonly JugadorDeSala[];
  partida: { fase: string } | null;
  sucesos: readonly { tipo: string }[];
};

export type TiposDeSala = TiposDeJuego & { vista: VistaDeJuego };

/** Los de texto se pintan como alerta; los demás ya vienen armados, con su `key`. */
export type Avisos = (string | ReactElement)[];

export interface JuegoEnPantalla {
  nombre: string;
  cupo: number;
}

export interface MesaDeSala<V, N extends string = string> {
  estado: V;
  /** Null: quien mira o la pantalla que hace de tablero. */
  yo: string | null;
  esAnfitrion: boolean;
  /** La hora del anfitrión, contra la que se miden los límites del estado. */
  tiempo(): number;
  alNegado(f: (motivo: N) => void): () => void;
  /** En los juegos con emotes. False si el ritmo no lo permite o no tiene asiento. */
  emotear?(n: number): boolean;
  /** Los que se ven en esta pantalla, incluidos los propios. */
  alEmote?(f: (de: string, n: number) => void): () => void;
  /** Solo el anfitrión. */
  iniciar(): void;
  expulsar(id: string): void;
  cerrarEntrada(cerrada: boolean): void;
  salir(): void;
}
