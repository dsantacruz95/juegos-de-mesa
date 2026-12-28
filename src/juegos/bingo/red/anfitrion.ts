// La sala de BINGO. Quien la crea canta: ve lo que nadie más recibe, y solo lo lee aquí.
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import { azarCripto } from '../../../azar';
import { objetivoDe, type Objetivo } from '../motor';
import { cabinaDe, type Cabina } from './cabina';
import { bingo, type TiposBingo } from './juego';
import type { VistaBingo } from './mensajes';

export type { Cabina };

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  objetivo: Objetivo;
  /** Por defecto, criptográfico: de él salen cartillas y bolillas. */
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<VistaBingo>;

export class Anfitrion extends AnfitrionDeSala<TiposBingo> {
  /** Solo para la pantalla de quien canta. */
  cabina(): Cabina {
    return cabinaDe(this.motorLocal());
  }

  sacar(partida: number, van: number) {
    return this.jugarLocal({ tipo: 'sacar', partida, van });
  }

  resolver(canto: number, vale: boolean) {
    return this.jugarLocal({ tipo: vale ? 'aceptar' : 'rechazar', canto });
  }

  terminarSinGanador(partida: number) {
    return this.jugarLocal({ tipo: 'terminar', partida });
  }

  ponerObjetivo(objetivo: Objetivo) {
    return this.jugarLocal({ tipo: 'objetivo', objetivo });
  }

  // Lo mismo que hace un invitado, si el cantador también juega.

  marcar(partida: number, numero: number) {
    return this.jugarLocal({ tipo: 'marcar', partida, numero });
  }

  cantar(partida: number) {
    return this.jugarLocal({ tipo: 'cantar', partida });
  }

  cambiarCartilla(cartilla: number) {
    return this.jugarLocal({ tipo: 'cambiar', cartilla });
  }
}

/** Con `apodo: null` el cantador no juega. Rechaza con un `FalloSala` o un `FalloConexion`. */
export async function crearAnfitrion({ objetivo, ...opciones }: OpcionesAnfitrion): Promise<Anfitrion> {
  return abrirSala(Anfitrion, bingo(objetivo), { ...opciones, azar: opciones.azar ?? azarCripto });
}

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number };

/** Sigue la sala de quien se fue. El objetivo y todo lo demás vienen en la copia. */
export async function tomarAnfitrion(codigo: string, opciones: OpcionesDeRelevo): Promise<Anfitrion> {
  return tomarSala(Anfitrion, bingo(objetivoDe('full')), codigo, { ...opciones, azar: opciones.azar ?? azarCripto });
}
