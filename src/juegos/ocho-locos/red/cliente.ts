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

  /** Con el enlace caído lo que se toca no sale. */
  conectado(): boolean {
    return this.vista().situacion === 'dentro';
  }

  /** Avisa de cada vuelta tras un corte: lo enviado antes ya está en el estado o se perdió. */
  alReconectar(f: () => void): () => void {
    let antes = this.vista().situacion;
    return this.observar(({ situacion }) => {
      if (antes === 'reconectando' && situacion === 'dentro') f();
      antes = situacion;
    });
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
