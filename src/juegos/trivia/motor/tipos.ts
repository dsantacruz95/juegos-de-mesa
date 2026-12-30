import type { AccionDeSala, Contexto, JugadorDeSala } from '../../../sala/nucleo/juego';
import type { Materia, Pregunta } from '../preguntas/tipos';
import type { METAS, SEGUNDOS } from './constantes';

export type Banco = Readonly<Record<Materia, readonly Pregunta[]>>;
/** Solo quien dirige tiene el banco: llega de fuera, como el reloj y el azar. */
export type ContextoTrivia = Contexto & { banco: Banco };

export interface Opciones {
  /** Cuántos equipos hay; 0 es todos contra todos. */
  equipos: number;
  meta: (typeof METAS)[number];
  segundos: (typeof SEGUNDOS)[number];
}

export interface Jugador extends JugadorDeSala {
  equipo: number | null;
}

/** Quien compite: una persona o un equipo. */
export interface Competidor {
  /** El de la persona, o `e0` a `e3`. */
  id: string;
  /** El apodo, por si se va antes de la tabla final. Vacío en un equipo. */
  nombre: string;
  miembros: string[];
  /** Quien gira y elige por los suyos en esta ronda. */
  capitan: string;
  focos: number;
  personajes: Materia[];
  /** Aún tiene su «Quita dos». */
  comodin: boolean;
}

/** `doble` es de quien tiene la ruleta; `viti`, un personaje sin gastar focos. */
export type Por = 'foco' | 'doble' | 'personaje' | 'viti';
export interface Va {
  materia: Materia;
  por: Por;
}

export type Fase = 'gira' | 'girando' | 'elige' | 'pregunta' | 'resultado' | 'finPartida';

/** Cómo le fue a cada competidor; `opcion` es null si no respondió. */
export interface Nota {
  opcion: number | null;
  acerto: boolean;
}

export interface Partida {
  id: number;
  fase: Fase;
  /** Cuenta las preguntas. */
  ronda: number;
  /** Null: la fase no vence, o se espera a que vuelva alguien. */
  hasta: number | null;
  /** Quién tiene la ruleta y cuántas preguntas seguidas lleva con ella. */
  turno: { de: string; seguidas: number };
  /** El lugar en `RULETA` donde para. */
  casilla: number | null;
  /** La de la pregunta de todos. */
  materia: Materia | null;
  /** Quiénes responden esta ronda, y por qué. */
  va: Record<string, Va>;
  desempate: { entre: string[]; van: number } | null;
  competidores: Competidor[];
  notas: Record<string, Nota> | null;
  ganadores: string[];
}

/** Una pregunta en juego, con las opciones ya mezcladas. */
export interface Viva {
  texto: string;
  opciones: string[];
  correcta: number;
  dato: string | null;
}

export type DatosSuceso =
  | { tipo: 'empieza' | 'desempate' | 'fin' }
  | { tipo: 'personaje'; de: string; materia: Materia }
  | { tipo: 'salio'; apodo: string };
export type Suceso = DatosSuceso & { id: number };

export interface EstadoTrivia {
  jugadores: Jugador[];
  opciones: Opciones;
  partida: Partida | null;
  sucesos: Suceso[];
  version: number;
  /** Nada de esto sale de quien dirige sin pasar por `red/vista.ts`. */
  privado: {
    /** Por materia: quienes van por la misma comparten pregunta. */
    vivas: Partial<Record<Materia, Viva>>;
    /** Lo respondido por cada persona, en el orden en que llegó. */
    respuestas: Record<string, number>;
    /** Las opciones que «Quita dos» borró, por competidor. */
    quitadas: Record<string, number[]>;
    /** El personaje que cada competidor con tres focos ya eligió. */
    elegidos: Record<string, Materia>;
    /** Lugares del banco ya preguntados en esta sala. */
    usadas: Partial<Record<Materia, number[]>>;
    tope: number;
    /** Mientras se espera a que vuelva alguien: desde cuándo, y lo que le quedaba a la fase. */
    pausa: { desde: number; resta: number } | null;
    siguienteId: number;
    revisado: number | null;
  };
}

/** Lo que juega una persona, sin `jugadorId`. Las cuatro últimas solo las hace quien dirige. */
export type AccionTrivia =
  | { tipo: 'girar'; ronda: number }
  | { tipo: 'elegir'; partida: number; materia: Materia }
  | { tipo: 'responder'; ronda: number; opcion: number }
  | { tipo: 'quitar'; ronda: number }
  | { tipo: 'equipo'; equipo: number }
  | { tipo: 'configurar'; opciones: Opciones }
  | { tipo: 'mezclar' }
  | { tipo: 'terminar'; partida: number };

export type Accion = AccionDeSala | (AccionTrivia & { jugadorId: string });

/** Lo que se le puede negar a quien juega desde su celular. */
export type MotivoNegado = 'a_destiempo' | 'no_te_toca' | 'no_juegas' | 'sin_comodin' | 'en_curso' | 'en_pausa';
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'faltan_equipos' | 'no_existe' | 'sin_senal';

export interface Resultado {
  estado: EstadoTrivia;
  negado: MotivoNegado | MotivoLocal | null;
}
