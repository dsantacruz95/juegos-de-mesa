import type { Calidad, EscenaBase, OpcionesEscena } from '../../../escena/tipos';
import type { Partida, Suceso } from '../motor';

export type { OpcionesEscena };

export interface EstadoEscena {
  partida: Pick<Partida, 'letras' | 'orden' | 'vivos'>;
  /** Últimos segundos del turno: el anillo late en rojo. */
  apurado: boolean;
}

/** No conoce la red ni el motor: solo pinta lo que le pasan. */
export interface Escena extends EscenaBase {
  actualizar(estado: EstadoEscena): void;
  animar(suceso: Suceso): void;
  /** Un cuadro ahora, aunque esté en pausa. */
  dibujar(): void;
  medidas(): {
    cuadros: number;
    animando: boolean;
    particulas: number;
    calidad: Calidad;
    movimientoReducido: boolean;
    geometrias: number;
    texturas: number;
  };
}
