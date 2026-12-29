// El invitado de Ocho locos: quien juega o solo mira.
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from '../../../sala/nucleo/cliente';
import type { CartaId, Color } from '../motor';
import { aplicarCambio } from './cambios';
import type { TiposOcho } from './juego';
import { EMOTES, MensajeAnfitrion, VERSION } from './mensajes';

export type OpcionesCliente = OpcionesDeCliente;
export type VistaCliente = VistaDeCliente<TiposOcho>;

export class Cliente extends ClienteDeSala<TiposOcho> {
  constructor(opciones: OpcionesCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio, emotes: EMOTES }, opciones);
  }

  jugar(turnoId: number, carta: CartaId, extra: { color?: Color; ultima?: true } = {}): void {
    this.accion({ tipo: 'jugar', turnoId, carta, ...extra });
  }

  robar(turnoId: number): void {
    this.accion({ tipo: 'robar', turnoId });
  }

  pasar(turnoId: number): void {
    this.accion({ tipo: 'pasar', turnoId });
  }

  gritar(ventanaId: number): void {
    this.accion({ tipo: 'gritar', ventanaId });
  }

  acusar(ventanaId: number): void {
    this.accion({ tipo: 'acusar', ventanaId });
  }
}
