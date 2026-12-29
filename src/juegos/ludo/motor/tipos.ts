import type { AccionDeSala } from '../../../sala/nucleo/juego';
import type { SEGUNDOS_DE_TURNO } from './constantes';

/** El color es también la casa: 0 abajo a la izquierda y se avanza en sentido horario. 0 y 2 van enfrentados. */
export type Color = 0 | 1 | 2 | 3;
export type Numero = 1 | 2 | 3 | 4 | 5 | 6;
/** De -1 (base) a 56 (meta), contado desde la salida del propio color. */
export type Avance = number;
export type Segundos = (typeof SEGUNDOS_DE_TURNO)[number];
export type Modo = 'todos' | 'parejas';
export type Largo = 'clasico' | 'rapido';

export interface Opciones {
  modo: Modo;
  largo: Largo;
  segundos: Segundos;
}

export interface Puesto {
  color: Color;
  jugadorId: string;
  /** Se guarda aquí: en parejas el color sigue aunque la persona ya no esté en la sala. */
  apodo: string;
  /** 4 en clásico y 2 en rápido. */
  fichas: Avance[];
  /** Límites vencidos seguidos. Desde 3, juega en automático. */
  vencidos: number;
  /** Salió de la sala (solo en parejas): su color sigue en automático. */
  salio?: true;
}

export interface Turno {
  /** Cambia en cada paso (tirar, elegir): lo atrasado o repetido no coincide y se rechaza. */
  id: number;
  color: Color;
  /** El color de las fichas que mueve: el suyo o, con las suyas ya en la meta, el de su pareja. */
  mueve: Color;
  paso: 'tirar' | 'elegir';
  /** Lo que salió, mientras elige. */
  dado: Numero | null;
  /** Seises seguidos que ya se jugaron. */
  seises: 0 | 1 | 2;
  /** Hora de la sala en que terminan las animaciones y empieza a correr el tiempo. */
  desde: number;
  limite: number | null;
}

export interface Partida {
  fase: 'jugando' | 'finPartida';
  /** Copia de las opciones con las que empezó: cambiarlas en la sala no toca la partida. */
  modo: Modo;
  largo: Largo;
  /** En orden de turno, que es el de los colores. */
  puestos: Puesto[];
  turno: Turno | null;
  /** Colores en orden de llegada: el primero (o los dos primeros, en parejas) ganó. */
  orden: Color[];
}

export interface Comida {
  color: Color;
  ficha: number;
  /** Dónde estaba, para que cualquier pantalla pueda animar el regreso. */
  de: Avance;
}

/** Por qué el juego actuó por alguien. */
export type Solo = 'tiempo' | 'ausente' | 'unica';

export type DatosSuceso =
  | { tipo: 'empieza'; color: Color }
  /** `nada`: por qué ese número no se juega. `solo`: lo tiró el juego. */
  | { tipo: 'dado'; color: Color; n: Numero; nada?: 'sin_jugada' | 'exacto' | 'tres_seis'; solo?: Exclude<Solo, 'unica'> }
  /** `por`: quien tira, si mueve las fichas de su pareja. */
  | { tipo: 'mueve'; color: Color; ficha: number; de: Avance; a: Avance; come: Comida[]; por?: Color; solo?: Solo }
  /** `sigue`: en parejas, su color queda en automático. */
  | { tipo: 'salio'; color: Color; apodo: string; sigue?: true }
  | { tipo: 'automatico'; color: Color }
  | { tipo: 'gana'; orden: Color[] }
  | { tipo: 'partida_detenida' };

/** `t`: la hora de la sala en que empieza. Nunca se pisan: cada uno arranca cuando acaba el anterior. */
export type Suceso = DatosSuceso & { id: number; t: number };

export interface JugadorLudo {
  id: string;
  apodo: string;
  conectado: boolean;
  /** Su casa. Se elige en la espera y se conserva entre partidas. */
  color: Color;
}

export interface EstadoLudo {
  jugadores: JugadorLudo[];
  opciones: Opciones;
  partida: Partida | null;
  sucesos: Suceso[];
  version: number;
  /** No se difunde. */
  privado: {
    siguienteId: number;
    revisado: number | null;
    /** El turno al que ya se le devolvió el tiempo por volver, y hasta cuándo puede estirarse. */
    repuesto?: { turno: number; tope: number };
  };
}

export type AccionLudo =
  | { tipo: 'tirar'; turnoId: number }
  | { tipo: 'mover'; turnoId: number; ficha: number }
  /** Salir del automático. */
  | { tipo: 'volvi' }
  /** Tomar una casa libre, fuera de una partida. */
  | { tipo: 'color'; color: Color }
  // Lo de abajo solo lo hace quien dirige: no existe como mensaje.
  | { tipo: 'acomodar'; quien: string; color: Color }
  | { tipo: 'opciones'; opciones: Opciones };

export type MotivoNegado = 'no_es_tu_turno' | 'jugada_invalida' | 'color_ocupado' | 'en_curso';
export type MotivoLocal = 'sala_llena' | 'faltan_jugadores' | 'no_existe' | 'sin_senal';

/** Una jugada posible con el número que salió. */
export interface Jugada {
  ficha: number;
  de: Avance;
  a: Avance;
  come: Comida[];
}

export type Accion = AccionDeSala | (AccionLudo & { jugadorId: string });

export interface Resultado {
  estado: EstadoLudo;
  negado: MotivoNegado | MotivoLocal | null;
}
