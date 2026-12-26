// El invitado de ¡Zas!: el núcleo de salas con su protocolo v2.
import type { TiposZas } from './anfitrion';
import { aplicarCambio } from './cambios';
import { MensajeAnfitrion, VERSION } from './mensajes';
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from './nucleo/cliente';

export { PING_MS, PLAZO_CONEXION_MS, PLAZO_INTENTO_MS, REINTENTO_MS, SIN_RESPUESTA_MS } from './nucleo/cliente';

/** ¡Zas! no admite mirar. */
export type OpcionesCliente = Omit<OpcionesDeCliente, 'mirar'>;
export type VistaCliente = VistaDeCliente<TiposZas>;

export class Cliente extends ClienteDeSala<TiposZas> {
  constructor(opciones: OpcionesCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio }, opciones);
  }

  jugar(turnoId: number, palabra: string): void {
    this.accion({ tipo: 'jugar', turnoId, palabra });
  }

  impugnar(jugadaId: number): void {
    this.accion({ tipo: 'impugnar', jugadaId });
  }

  votar(votoId: number, vale: boolean): void {
    this.accion({ tipo: 'votar', votoId, vale });
  }
}
