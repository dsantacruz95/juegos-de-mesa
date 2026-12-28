import type { EscenaBase } from '../../../escena/tipos';

/** Un rectángulo de la página, en px de CSS desde la esquina del canvas. */
export interface Zona {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Dónde va cada cosa; lo que falte no se dibuja. */
export interface Zonas {
  objetivo?: Zona;
  bolilla?: Zona;
  bombo?: Zona;
  /** Las 25 casillas, por filas. */
  casillas?: readonly Zona[];
}

/** Solo lo que se ve en ese momento: la escena no guarda bolillas anteriores. */
export interface EstadoEscena {
  objetivo: number;
  /** `clave` cambia con cada bolilla, aunque el número se repita en otra partida. */
  bolilla: { clave: string; numero: number } | null;
  marcas: number;
  /** Tocadas a la espera de que quien dirige confirme: la ficha queda en el aire. */
  pendientes: number;
  /** Las que ya no están en el bombo. Solo la pestaña del cantador las conoce. */
  fuera: readonly number[];
  /** En la espera, el objetivo se llena una y otra vez. */
  repite?: boolean;
}

export interface Medidas {
  cuadros: number;
  calidad: 'alta' | 'baja';
  movimientoReducido: boolean;
  /** El bombo da vueltas o está mezclando. */
  girando: boolean;
  enBombo: number;
  /** El número pintado en la bolilla, o nada. */
  bolilla: number | null;
  /** Dónde se ve cada ficha, en px del canvas; `null` si la casilla no tiene. */
  fichas: ([number, number] | null)[];
  geometrias: number;
  texturas: number;
  llamadas: number;
  triangulos: number;
}

export interface EscenaBingo extends EscenaBase {
  colocar(zonas: Zonas): void;
  actualizar(estado: EstadoEscena): void;
  /** Un cuadro ahora, aunque esté en pausa. */
  dibujar(): void;
  medidas(): Medidas;
}
