// Ocho locos visto por la capa de salas.
import type { JuegoDeSala } from '../../../sala/nucleo/juego';
import type { MotivoRechazo } from '../../../sala/nucleo/mensajes';
import {
  aplicar,
  avanzar,
  crearEstado,
  MAX_JUGADORES,
  type AccionOcho,
  type EstadoOcho,
  type MotivoLocal,
  type MotivoNegado,
  type Opciones,
} from '../motor';
import { aplicarCambio, diferencia } from './cambios';
import { EMOTES, Guardado, Hola, MensajeAnfitrion, MensajeDeAsiento, VERSION, type Cambio, type VistaOcho } from './mensajes';
import { vistaPara } from './vista';

/** Cada uno ocupa una de las conexiones gratuitas. */
export const MAX_MIRANDO = 4;

export type TiposOcho = {
  estado: EstadoOcho;
  vista: VistaOcho;
  cambio: Cambio;
  accion: AccionOcho;
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

export const ochoLocos = (opciones?: Opciones): JuegoDeSala<TiposOcho> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: MAX_MIRANDO,
  emotes: EMOTES,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  relevo: (e) => (e.partida?.fase === 'turno' ? 'solo' : null),
  crear: () => crearEstado(opciones),
  aplicar,
  avanzar,
  vista: vistaPara,
  diferencia,
  aplicarCambio,
});
