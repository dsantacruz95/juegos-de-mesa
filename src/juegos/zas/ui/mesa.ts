// Lo que la sala de espera y la partida necesitan, igual para quien creó la sala y para quien entró.
import type { MotivoLocal, MotivoNegado } from '../motor';
import type { EstadoPublico } from '../../../sala/mensajes';

export interface Mesa {
  estado: EstadoPublico;
  yo: string;
  esAnfitrion: boolean;
  /** La hora del anfitrión, contra la que se miden los límites del estado. */
  tiempo(): number;
  jugar(turnoId: number, palabra: string): void;
  impugnar(jugadaId: number): void;
  votar(votoId: number, vale: boolean): void;
  alNegado(f: (motivo: MotivoNegado | MotivoLocal) => void): () => void;
  /** Solo el anfitrión. */
  iniciar(): void;
  expulsar(jugadorId: string): void;
  cerrarEntrada(cerrada: boolean): void;
  salir(): void;
}
