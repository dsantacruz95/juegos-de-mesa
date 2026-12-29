import type { EscenaBase, OpcionesEscena as OpcionesComunes } from '../../../escena/tipos';
import type { Cuadro } from '../guion';
import type { Avance, Color, Punto } from '../motor';
import type { Objeto } from './listaDeObjetos';

export interface OpcionesEscena extends OpcionesComunes {
  /** Sin gestos en reposo: para comparar capturas. */
  quieta?: boolean;
}

/** Un rectángulo de la página, en px desde la esquina del canvas. */
export interface Zona {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export interface Zonas {
  tablero: Zona;
  /** Donde descansa el dado de quien juega. */
  dado?: Zona;
  /** La placa de cada jugador: de ahí salen y ahí caen los objetos. */
  placas: Partial<Record<Color, Zona>>;
  /** Donde se para la mascota de cada jugador: su ficha en grande. Solo donde hay lugar (PC y mesa). */
  mascotas: Partial<Record<Color, Zona>>;
}

export interface Elegible {
  ficha: number;
  color: Color;
  de: Avance;
  a: Avance;
}

export interface EstadoEscena {
  /** Fichas por color: 4 o 2. */
  porCasa: 2 | 4;
  /** El color que queda abajo a la izquierda. */
  frente: Color;
  /** Vista desde arriba y cada ficha mirando a su lado: un equipo al centro de la mesa. */
  mesa: boolean;
  /** De quién es el turno que se está viendo. */
  turno: Color | null;
  /** El dado espera un toque en esta pantalla. */
  invita: boolean;
  elegibles: readonly Elegible[];
  /** La jugada señalada con el foco o el puntero. */
  senalada: number | null;
  cuadro: (ahora: number) => Cuadro;
}

export interface Lanzado {
  id: number;
  objeto: Objeto;
  de: Color;
  a: Color;
  /** Cuándo salió, en el reloj de la escena. */
  desde: number;
}

export interface Medidas {
  cuadros: number;
  calidad: 'alta' | 'baja';
  movimientoReducido: boolean;
  llamadas: number;
  triangulos: number;
  geometrias: number;
  texturas: number;
  /** El recuadro del tablero en px del canvas: tiene que caber en su zona. */
  tablero: Zona;
}

export interface EscenaLudo extends EscenaBase {
  colocar(zonas: Zonas): void;
  actualizar(estado: EstadoEscena): void;
  lanzar(lanzado: Lanzado): void;
  /** Dónde se ve cada ficha elegible, en px del canvas. */
  puntos(): { ficha: number; x: number; y: number }[];
  /** Un punto del tablero, ya girado, en px del canvas. */
  proyectar(en: Punto): { x: number; y: number };
  dibujar(): void;
  medidas(): Medidas;
}
