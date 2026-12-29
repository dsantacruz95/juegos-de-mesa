// Lo que las pantallas de Ocho locos pueden pedir.
import type { MesaDeSala } from '../../../ui/mesa';
import type { CartaId, Color, MotivoLocal, MotivoNegado } from '../motor';
import type { VistaOcho } from '../red/mensajes';

export interface MesaOcho extends MesaDeSala<VistaOcho, MotivoNegado | MotivoLocal> {
  jugar(turnoId: number, carta: CartaId, extra: { color?: Color; ultima?: true }): void;
  robar(turnoId: number): void;
  pasar(turnoId: number): void;
  gritar(ventanaId: number): void;
  acusar(ventanaId: number): void;
  /** Solo quien dirige. */
  mezclar(): void;
  sentarse(apodo: string): void;
  /** Solo quien entró: su enlace puede caerse. */
  conectado?(): boolean;
  alReconectar?(f: () => void): () => void;
}
