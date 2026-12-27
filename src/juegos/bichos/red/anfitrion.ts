// La sala de BICHOS: el núcleo de salas con sus reglas y su protocolo.
import { abrirSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import { azarCripto, type CartaId, type Objetivo, type Segundos } from '../motor';
import { bichos, type TiposBichos } from './juego';
import type { VistaBichos } from './mensajes';

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  segundos: Segundos;
  /** Por defecto, criptográfico: de él sale el orden del mazo. */
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<VistaBichos>;

export class Anfitrion extends AnfitrionDeSala<TiposBichos> {
  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo) {
    return this.jugarLocal({ tipo: 'jugar', turnoId, carta, objetivo });
  }

  descartar(turnoId: number, cartas: CartaId[]) {
    return this.jugarLocal({ tipo: 'descartar', turnoId, cartas });
  }
}

/** Con `apodo: null` la pantalla es el tablero. Rechaza con un `FalloSala` o un `FalloConexion`. */
export const crearAnfitrion = async ({ segundos, ...opciones }: OpcionesAnfitrion): Promise<Anfitrion> =>
  abrirSala(Anfitrion, bichos(segundos), { ...opciones, azar: opciones.azar ?? azarCripto });
