import type { EscenaBase, OpcionesEscena } from '../../../escena/tipos';

export type { OpcionesEscena };

export interface EstadoEscena {
  /** Cambia con cada persona: su carta sale y entra la siguiente. */
  turno: number;
  /** Cartas del mazo detrás de la actual. */
  faltan: number;
  destapada: boolean;
  /** Cuánto sube la carta para que el dedo no tape el texto, en px. */
  alza: number;
  revelada: boolean;
}

/** No sabe nada del juego: ni la palabra ni quién es el impostor. */
export interface Escena extends EscenaBase {
  actualizar(estado: EstadoEscena): void;
  /** La carta 3D cae sobre esta caja; se llama al cambiar de tamaño o de sitio. */
  medir(caja: HTMLElement): void;
  /** Lo que gira junto con la cara: el texto. */
  seguir(capa: HTMLElement | null): void;
  /** Dónde está el dedo sobre la carta, de -1 a 1. */
  inclinar(x: number, y: number): void;
  /** Avance de "Revelar", de 0 a 1. */
  cargar(parte: number): void;
  /** Avisa, una vez, cuando ya se dibujó un cuadro con la carta tapada. */
  alCubrir(aviso: () => void): void;
  /** Un cuadro ahora, aunque esté en pausa. */
  dibujar(): void;
  medidas(): {
    cuadros: number;
    animando: boolean;
    calidad: 'alta' | 'baja';
    movimientoReducido: boolean;
    geometrias: number;
    texturas: number;
    /** Las cuatro esquinas de la carta en la página, en px CSS. */
    esquinas: [number, number][];
  };
}
