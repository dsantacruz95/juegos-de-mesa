// El invitado de BICHOS: quien juega o solo mira.
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from '../../../sala/nucleo/cliente';
import type { CartaId, Objetivo } from '../motor';
import { aplicarCambio } from './cambios';
import type { TiposBichos } from './juego';
import { EMOTES, MensajeAnfitrion, VERSION } from './mensajes';

export type OpcionesCliente = OpcionesDeCliente;
export type VistaCliente = VistaDeCliente<TiposBichos>;

export class Cliente extends ClienteDeSala<TiposBichos> {
  constructor(opciones: OpcionesCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio, emotes: EMOTES }, opciones);
  }

  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo): void {
    this.accion({ tipo: 'jugar', turnoId, carta, objetivo });
  }

  descartar(turnoId: number, cartas: CartaId[]): void {
    this.accion({ tipo: 'descartar', turnoId, cartas });
  }

  frenar(turnoId: number): void {
    this.accion({ tipo: 'frenar', turnoId });
  }

  terminarPaso(turnoId: number): void {
    this.accion({ tipo: 'terminar', turnoId });
  }
}
