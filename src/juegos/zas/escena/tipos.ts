import type { Partida, Suceso } from '../motor';

export type Calidad = 'alta' | 'baja';

export interface OpcionesEscena {
  calidad: Calidad;
  movimientoReducido: boolean;
  /** Reloj de las animaciones. */
  ahora?: () => number;
}

export interface EstadoEscena {
  partida: Pick<Partida, 'letras' | 'orden' | 'vivos'>;
  /** Últimos segundos del turno: el anillo late en rojo. */
  apurado: boolean;
}

/** No conoce la red ni el motor: solo pinta lo que le pasan. */
export interface Escena {
  actualizar(estado: EstadoEscena): void;
  animar(suceso: Suceso): void;
  redimensionar(): void;
  reducirMovimiento(reducido: boolean): void;
  /** Con la pestaña oculta no se dibuja. */
  pausar(pausada: boolean): void;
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
  liberar(): void;
}
