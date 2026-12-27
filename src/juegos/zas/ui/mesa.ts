// Lo que la sala de espera y la partida necesitan, igual para quien creó la sala y para quien entró.
import type { MotivoLocal, MotivoNegado } from '../motor';
import type { EstadoPublico } from '../../../sala/mensajes';
import type { MesaDeSala } from '../../../ui/mesa';

export interface Mesa extends MesaDeSala<EstadoPublico, MotivoNegado | MotivoLocal> {
  yo: string;
  jugar(turnoId: number, palabra: string): void;
  impugnar(jugadaId: number): void;
  votar(votoId: number, vale: boolean): void;
  /** Solo el anfitrión, con la partida en pausa. */
  detener?(): void;
}
