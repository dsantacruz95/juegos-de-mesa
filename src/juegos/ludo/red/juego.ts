// Ludo visto por la capa de salas.
import type { JuegoDeSala } from '../../../sala/nucleo/juego';
import type { MotivoRechazo } from '../../../sala/nucleo/mensajes';
import { aplicar, avanzar, crearEstado, MAX_JUGADORES, type AccionLudo, type EstadoLudo, type MotivoLocal, type MotivoNegado, type Opciones } from '../motor';
import { aplicarCambio, diferencia } from './cambios';
import { EMOTES, Guardado, Hola, MensajeAnfitrion, MensajeDeAsiento, VERSION, type Cambio, type VistaLudo } from './mensajes';
import { vistaPara } from './vista';

/** Cada uno ocupa una de las conexiones gratuitas. */
export const MAX_MIRANDO = 4;

export type TiposLudo = {
  estado: EstadoLudo;
  vista: VistaLudo;
  cambio: Cambio;
  accion: AccionLudo;
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

export const ludo = (opciones?: Opciones): JuegoDeSala<TiposLudo> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: MAX_MIRANDO,
  emotes: EMOTES,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  // No hay nada oculto: quien esté sentado puede seguir la sala.
  relevo: () => 'solo',
  crear: () => crearEstado(opciones),
  aplicar,
  avanzar,
  vista: vistaPara,
  diferencia,
  aplicarCambio,
});
