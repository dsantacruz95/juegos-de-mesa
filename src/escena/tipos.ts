export type Calidad = 'alta' | 'baja';

export interface OpcionesEscena {
  calidad: Calidad;
  movimientoReducido: boolean;
  /** Reloj de las animaciones. */
  ahora?: () => number;
  /** Ni con la calidad baja alcanza: se libera la escena y queda la versión 2D. */
  rendirse?: () => void;
}

/** Lo que `useEscena` maneja de cualquier escena. */
export interface EscenaBase {
  /** Tras crearse y cada vez que cambia el tamaño del canvas. */
  redimensionar(): void;
  reducirMovimiento(reducido: boolean): void;
  /** Con la pestaña oculta no se dibuja. */
  pausar(pausada: boolean): void;
  liberar(): void;
}

export type CrearEscena<E extends EscenaBase> = (canvas: HTMLCanvasElement, opciones: OpcionesEscena) => E | Promise<E>;
