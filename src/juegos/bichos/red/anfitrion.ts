// La sala de BICHOS: el núcleo de salas con sus reglas y su protocolo.
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import { azarCripto, type CartaId, type Objetivo, type OpcionesDeMazo, type Segundos } from '../motor';
import { bichos, type TiposBichos } from './juego';
import type { VistaBichos } from './mensajes';

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  segundos: Segundos;
  mazoCon?: OpcionesDeMazo;
  /** Por defecto, criptográfico: de él sale el orden del mazo. */
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<VistaBichos>;

export class Anfitrion extends AnfitrionDeSala<TiposBichos> {
  jugar(turnoId: number, carta: CartaId, objetivo?: Objetivo) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'jugar', turnoId, carta, objetivo });
  }

  descartar(turnoId: number, cartas: CartaId[]) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'descartar', turnoId, cartas });
  }

  frenar(turnoId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'frenar', turnoId });
  }

  terminarPaso(turnoId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'terminar', turnoId });
  }
}

/** Con `apodo: null` la pantalla es el tablero. Rechaza con un `FalloSala` o un `FalloConexion`. */
export const crearAnfitrion = async ({ segundos, mazoCon, ...opciones }: OpcionesAnfitrion): Promise<Anfitrion> =>
  abrirSala(Anfitrion, bichos(segundos, mazoCon), { ...opciones, azar: opciones.azar ?? azarCripto });

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number };

/** Sigue la sala de quien se fue. */
export const tomarAnfitrion = (codigo: string, opciones: OpcionesDeRelevo): Promise<Anfitrion> =>
  tomarSala(Anfitrion, bichos(null), codigo, { ...opciones, azar: opciones.azar ?? azarCripto });
