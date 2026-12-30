// El invitado de Trivia: quien juega o solo mira.
import { ClienteDeSala, type OpcionesDeCliente, type VistaDeCliente } from '../../../sala/nucleo/cliente';
import type { Materia } from '../preguntas/tipos';
import { aplicarCambio } from './cambios';
import type { TiposTrivia } from './juego';
import { EMOTES, MensajeAnfitrion, VERSION } from './mensajes';

export type VistaCliente = VistaDeCliente<TiposTrivia>;

export class Cliente extends ClienteDeSala<TiposTrivia> {
  constructor(opciones: OpcionesDeCliente) {
    super({ version: VERSION, deAnfitrion: MensajeAnfitrion, aplicarCambio, emotes: EMOTES }, opciones);
  }

  girar(ronda: number): void {
    this.accion({ tipo: 'girar', ronda });
  }

  elegir(partida: number, materia: Materia): void {
    this.accion({ tipo: 'elegir', partida, materia });
  }

  responder(ronda: number, opcion: number): void {
    this.accion({ tipo: 'responder', ronda, opcion });
  }

  quitar(ronda: number): void {
    this.accion({ tipo: 'quitar', ronda });
  }

  cambiarDeEquipo(equipo: number): void {
    this.accion({ tipo: 'equipo', equipo });
  }
}
