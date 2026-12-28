// BICHOS visto por la capa de salas.
import type { JuegoDeSala } from '../../../sala/nucleo/juego';
import type { MotivoRechazo } from '../../../sala/nucleo/mensajes';
import {
  aplicar,
  avanzar,
  crearEstado,
  MAX_JUGADORES,
  type AccionBichos,
  type EstadoBichos,
  type MotivoLocal,
  type MotivoNegado,
  type OpcionesDeMazo,
  type Segundos,
} from '../motor';
import { aplicarCambio, diferencia } from './cambios';
import { EMOTES, Guardado, Hola, MensajeAnfitrion, MensajeDeAsiento, VERSION, type Cambio, type VistaBichos } from './mensajes';
import { vistaPara } from './vista';

/** Cada uno ocupa una de las conexiones gratuitas. */
export const MAX_MIRANDO = 4;

export type TiposBichos = {
  estado: EstadoBichos;
  vista: VistaBichos;
  cambio: Cambio;
  accion: AccionBichos;
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

export const bichos = (segundos: Segundos, mazoCon?: OpcionesDeMazo): JuegoDeSala<TiposBichos> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: MAX_MIRANDO,
  emotes: EMOTES,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  relevo: (e) => (e.partida?.fase === 'turno' ? 'solo' : null),
  crear: () => crearEstado(segundos, mazoCon),
  aplicar,
  avanzar,
  vista: vistaPara,
  diferencia,
  aplicarCambio,
});
