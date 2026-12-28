// El invitado de BINGO: quien juega o solo mira.
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from '../../../sala/nucleo/cliente';
import { aplicarCambio } from './cambios';
import type { TiposBingo } from './juego';
import { MensajeAnfitrion, VERSION } from './mensajes';

export type VistaCliente = VistaDeCliente<TiposBingo>;

export class Cliente extends ClienteDeSala<TiposBingo> {
  constructor(opciones: OpcionesDeCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio }, opciones);
  }

  marcar(partida: number, numero: number): void {
    this.accion({ tipo: 'marcar', partida, numero });
  }

  cantar(partida: number): void {
    this.accion({ tipo: 'cantar', partida });
  }

  cambiarCartilla(cartilla: number): void {
    this.accion({ tipo: 'cambiar', cartilla });
  }
}
