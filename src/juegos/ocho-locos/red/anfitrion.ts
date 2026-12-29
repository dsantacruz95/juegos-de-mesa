// La sala de Ocho locos: el núcleo de salas con sus reglas y su protocolo.
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import { azarCripto, type CartaId, type Color, type Opciones } from '../motor';
import { ochoLocos, type TiposOcho } from './juego';
import type { VistaOcho } from './mensajes';

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  opciones?: Opciones;
  /** Por defecto, criptográfico: de él sale el orden del mazo. */
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<VistaOcho>;

export class Anfitrion extends AnfitrionDeSala<TiposOcho> {
  jugar(turnoId: number, carta: CartaId, extra: { color?: Color; ultima?: true } = {}) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'jugar', turnoId, carta, ...extra });
  }

  robar(turnoId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'robar', turnoId });
  }

  pasar(turnoId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'pasar', turnoId });
  }

  gritar(ventanaId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'gritar', ventanaId });
  }

  acusar(ventanaId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'acusar', ventanaId });
  }

  /** Cambia las parejas en la sala de espera. */
  mezclar() {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'mezclar' });
  }
}

/** Con `apodo: null` la pantalla es el tablero. Rechaza con un `FalloSala` o un `FalloConexion`. */
export const crearAnfitrion = async ({ opciones, ...resto }: OpcionesAnfitrion): Promise<Anfitrion> =>
  abrirSala(Anfitrion, ochoLocos(opciones), { ...resto, azar: resto.azar ?? azarCripto });

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number };

/** Sigue la sala de quien se fue: las reglas vienen en la copia. */
export const tomarAnfitrion = (codigo: string, opciones: OpcionesDeRelevo): Promise<Anfitrion> =>
  tomarSala(Anfitrion, ochoLocos(), codigo, { ...opciones, azar: opciones.azar ?? azarCripto });
