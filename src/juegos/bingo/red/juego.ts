// BINGO visto por la capa de salas.
import type { JuegoDeSala } from '../../../sala/nucleo/juego';
import type { MotivoRechazo } from '../../../sala/nucleo/mensajes';
import { aplicar, avanzar, crearEstado, MAX_JUGADORES, type AccionBingo, type EstadoBingo, type MotivoLocal, type MotivoNegado, type Objetivo } from '../motor';
import { aplicarCambio, diferencia } from './cambios';
import { Guardado, Hola, MensajeAnfitrion, MensajeDeAsiento, VERSION, type Cambio, type VistaBingo } from './mensajes';
import { vistaPara } from './vista';

/** Cada uno ocupa una de las conexiones gratuitas. */
export const MAX_MIRANDO = 4;

export type TiposBingo = {
  estado: EstadoBingo;
  vista: VistaBingo;
  cambio: Cambio;
  accion: AccionBingo;
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

export const bingo = (objetivo: Objetivo): JuegoDeSala<TiposBingo> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: MAX_MIRANDO,
  // La sala entera puede llegar a la vez.
  maxSinAsiento: MAX_JUGADORES + MAX_MIRANDO,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  // Quien canta ve las bolillas: a media partida se pregunta, nadie lo recibe sin aceptarlo.
  relevo: (e) => (e.partida?.fase === 'jugando' ? 'pide' : null),
  crear: () => crearEstado(objetivo),
  aplicar,
  avanzar,
  vista: vistaPara,
  diferencia,
  aplicarCambio,
});
