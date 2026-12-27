// La sala de ¡Zas!: el núcleo de salas con sus reglas y su protocolo v3.
import {
  aplicar,
  avanzar,
  crearEstado,
  MAX_JUGADORES,
  type Accion,
  type EstadoJuego,
  type MotivoLocal,
  type MotivoNegado,
} from '../juegos/zas/motor';
import { aplicarCambio, diferencia } from './cambios';
import {
  Guardado,
  Hola,
  MensajeAnfitrion,
  MensajeDeAsiento,
  VERSION,
  type Cambio,
  type EstadoPublico,
  type MotivoRechazo,
} from './mensajes';
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from './nucleo/anfitrion';
import type { JuegoDeSala } from './nucleo/juego';

export {
  BLOQUEO_MS,
  FALLOS_POR_IDENTIDAD,
  FALLOS_POR_SALA,
  LIBERAR_ASIENTO_MS,
  MAX_INVALIDOS,
  MAX_SIN_ASIENTO,
  MAX_SIN_ASIENTO_POR_IDENTIDAD,
  POR_SEGUNDO,
  PULSO_MS,
  RAFAGA,
  SALUDO_MS,
  SILENCIO_MS,
  SIN_ASIENTO_MS,
  validarNombre,
  type FalloSala,
} from './nucleo/anfitrion';

export type TiposZas = {
  estado: EstadoJuego;
  vista: EstadoPublico;
  cambio: Cambio;
  accion:
    | { tipo: 'jugar'; turnoId: number; palabra: string }
    | { tipo: 'impugnar'; jugadaId: number }
    | { tipo: 'votar'; votoId: number; vale: boolean }
    /** Solo local: no está en `MensajeDeAsiento`, nadie puede pedirla por la red. */
    | { tipo: 'detener' };
  negado: MotivoNegado | MotivoLocal;
  rechazo: MotivoRechazo;
};

const zas = (categorias: readonly string[]): JuegoDeSala<TiposZas> => ({
  version: VERSION,
  maxJugadores: MAX_JUGADORES,
  maxMirando: 0,
  hola: Hola,
  deAsiento: MensajeDeAsiento,
  deAnfitrion: MensajeAnfitrion,
  guardado: Guardado,
  relevo: (e) => (e.partida && e.partida.fase !== 'finPartida' ? 'solo' : null),
  crear: () => crearEstado(categorias),
  aplicar: (e, a, c) => aplicar(e, a as Accion, c),
  avanzar: (e, { ahora, sinRed }) => avanzar(e, ahora, sinRed),
  // En ¡Zas! no hay nada oculto: todos reciben lo mismo.
  vista: (e, sala) => ({ ...sala, jugadores: e.jugadores, partida: e.partida, sucesos: e.sucesos }),
  diferencia,
  aplicarCambio,
});

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'apodo' | 'azar'> {
  categorias: readonly string[];
  apodo: string;
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<EstadoPublico>;

export class Anfitrion extends AnfitrionDeSala<TiposZas> {
  jugar(turnoId: number, palabra: string) {
    return this.jugarLocal({ tipo: 'jugar', turnoId, palabra });
  }

  impugnar(jugadaId: number) {
    return this.jugarLocal({ tipo: 'impugnar', jugadaId });
  }

  votar(votoId: number, vale: boolean) {
    return this.jugarLocal({ tipo: 'votar', votoId, vale });
  }

  /** Deja de esperar a la gente que falta y vuelve a la sala de espera. */
  detener() {
    return this.jugarLocal({ tipo: 'detener' });
  }
}

/** Rechaza con un `FalloSala` o un `FalloConexion`. */
export const crearAnfitrion = async (opciones: OpcionesAnfitrion): Promise<Anfitrion> =>
  abrirSala(Anfitrion, zas(opciones.categorias), { ...opciones, azar: opciones.azar ?? Math.random });

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number };

/** Sigue la sala de quien se fue. */
export const tomarAnfitrion = (codigo: string, opciones: OpcionesDeRelevo): Promise<Anfitrion> =>
  tomarSala(Anfitrion, zas([]), codigo, { ...opciones, azar: opciones.azar ?? Math.random });
