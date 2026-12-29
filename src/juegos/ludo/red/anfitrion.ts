// La sala de Ludo: el núcleo de salas con sus reglas y su protocolo.
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import { azarCripto } from '../../../azar';
import type { Color, Opciones } from '../motor';
import { ludo, type TiposLudo } from './juego';
import type { VistaLudo } from './mensajes';

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  opciones: Opciones;
  /** Por defecto, criptográfico: de él sale el dado. */
  azar?: () => number;
}

export type VistaAnfitrion = VistaDeSala<VistaLudo>;

export class Anfitrion extends AnfitrionDeSala<TiposLudo> {
  tirar(turnoId: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'tirar', turnoId });
  }

  mover(turnoId: number, ficha: number) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'mover', turnoId, ficha });
  }

  volvi() {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'volvi' });
  }

  tomarColor(color: Color) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'color', color });
  }

  // Solo de quien dirige.

  acomodar(quien: string, color: Color) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'acomodar', quien, color });
  }

  cambiarOpciones(opciones: Opciones) {
    if (this.sinSenal) return 'sin_senal' as const;
    return this.jugarLocal({ tipo: 'opciones', opciones });
  }
}

/** Con `apodo: null` la pantalla es el tablero. Rechaza con un `FalloSala` o un `FalloConexion`. */
export const crearAnfitrion = async ({ opciones: deJuego, ...opciones }: OpcionesAnfitrion): Promise<Anfitrion> =>
  abrirSala(Anfitrion, ludo(deJuego), { ...opciones, azar: opciones.azar ?? azarCripto });

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number };

/** Sigue la sala de quien se fue. Las opciones y todo lo demás vienen en la copia. */
export const tomarAnfitrion = (codigo: string, opciones: OpcionesDeRelevo): Promise<Anfitrion> =>
  tomarSala(Anfitrion, ludo(), codigo, { ...opciones, azar: opciones.azar ?? azarCripto });
