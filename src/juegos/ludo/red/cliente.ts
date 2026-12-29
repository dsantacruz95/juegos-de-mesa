// El invitado de Ludo: quien juega o solo mira.
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from '../../../sala/nucleo/cliente';
import type { Color } from '../motor';
import { aplicarCambio } from './cambios';
import type { TiposLudo } from './juego';
import { EMOTES, MensajeAnfitrion, VERSION } from './mensajes';

export type VistaCliente = VistaDeCliente<TiposLudo>;

export class Cliente extends ClienteDeSala<TiposLudo> {
  constructor(opciones: OpcionesDeCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio, emotes: EMOTES }, opciones);
  }

  tirar(turnoId: number): void {
    this.accion({ tipo: 'tirar', turnoId });
  }

  mover(turnoId: number, ficha: number): void {
    this.accion({ tipo: 'mover', turnoId, ficha });
  }

  volvi(): void {
    this.accion({ tipo: 'volvi' });
  }

  tomarColor(color: Color): void {
    this.accion({ tipo: 'color', color });
  }
}
