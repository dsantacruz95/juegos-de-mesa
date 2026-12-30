/** Las siete materias de la ruleta. Cada una tiene su archivo de preguntas con el mismo nombre. */
export const MATERIAS = ['peru', 'mundo', 'historia', 'ciencia', 'deporte', 'arte', 'cine'] as const;
export type Materia = (typeof MATERIAS)[number];

/** Una pregunta del banco. El motor mezcla las opciones: aquí la correcta va siempre aparte. */
export interface Pregunta {
  /** Hasta 90 caracteres, con sus signos «¿?». */
  readonly texto: string;
  /** Hasta 26 caracteres, como las malas. */
  readonly correcta: string;
  readonly malas: readonly [string, string, string];
  /** Se muestra con el resultado. Hasta 90 caracteres. */
  readonly dato?: string;
}
