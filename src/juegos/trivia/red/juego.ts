// Trivia vista por la capa de salas.
import type { JuegoDeSala } from '../../../sala/nucleo/juego';
import type { MotivoRechazo } from '../../../sala/nucleo/mensajes';
import { aplicar, avanzar, crearEstado, MAX_JUGADORES, type AccionTrivia, type Banco, type EstadoTrivia, type MotivoLocal, type MotivoNegado, type Opciones } from '../motor';
import { aplicarCambio, diferencia } from './cambios';
import { EMOTES, Guardado, Hola, MensajeAnfitrion, MensajeDeAsiento, VERSION, type Cambio, type VistaTrivia } from './mensajes';
import { vistaPara } from './vista';

/** Cada uno ocupa una de las conexiones gratuitas. */
export const MAX_MIRANDO = 4;

export type TiposTrivia = {
  estado: EstadoTrivia;
  vista: VistaTrivia;
  cambio: Cambio;
  accion: AccionTrivia;
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

export const trivia = (banco: Banco, opciones?: Opciones): JuegoDeSala<TiposTrivia> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: MAX_MIRANDO,
  // La sala entera puede llegar a la vez.
  maxSinAsiento: MAX_JUGADORES + MAX_MIRANDO,
  emotes: EMOTES,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  relevo: (e) => (e.partida && e.partida.fase !== 'finPartida' ? 'solo' : null),
  crear: () => crearEstado(opciones),
  aplicar: (e, accion, contexto) => aplicar(e, accion, { ...contexto, banco }),
  avanzar: (e, contexto) => avanzar(e, { ...contexto, banco }),
  vista: vistaPara,
  diferencia,
  aplicarCambio,
});
