export type FalloConexion =
  | 'sala_inexistente'
  | 'codigo_ocupado'
  | 'senalizacion_caida'
  | 'sin_conexion'
  /** La sala existe pero rechaza a esta identidad. */
  | 'vetado'
  /** No se ha entrado con Google. */
  | 'sin_cuenta';

/** La sala existe, pero quien la dirige se fue sin cerrarla. */
export interface SalaEnPausa {
  pausadaHace: number;
  /** La dirigía esta cuenta: puede retomarla sin esperar. */
  mia: boolean;
  relevo: Relevo;
}

/** Quién puede tomar el mando si el anfitrión se va: cualquiera sentado, quien lo acepte, o nadie. */
export type Relevo = 'solo' | 'pide' | null;

/** Lo que otro navegador necesita para seguir dirigiendo. */
export interface Copia {
  estado: string;
  /** Cuentas con asiento. */
  sentados: readonly string[];
  relevo: Relevo;
}

/** La sala propia que aún se puede retomar. */
export interface SalaGuardada {
  codigo: string;
  /** Hasta cuándo (`Date.now`); null si alguien la está dirigiendo desde otra página. */
  hasta: number | null;
  /** La del protocolo con que se guardó: dice de qué juego es. */
  version?: number;
}

export interface Enlace {
  /** Quién podría tomar el mando ahora. Solo lo pone quien se une. */
  readonly relevo?: Relevo;
  /** En el anfitrión, la identidad verificada de quien está al otro lado. */
  readonly identidad: string;
  enviar(texto: string): void;
  alRecibir(f: (texto: string) => void): void;
  /** Solo avisa si el cierre viene del otro lado o de un fallo, no de `cerrar()`. */
  alCerrar(f: () => void): void;
  /** Lo ya enviado alcanza a salir antes del cierre. */
  cerrar(): void;
}

export interface Anfitrionaje {
  /** La cuenta que dirige. */
  readonly identidad: string;
  /** Se escribe antes que los mensajes que se envíen después. */
  guardar(copia: Copia): void;
  /** Otra página dirige ahora la sala. */
  alPerderMando(f: () => void): void;
  /** Deja de dirigir sin cerrar la sala: queda en pausa para quien pueda seguirla. */
  abandonar(): void;
  alConectar(f: (e: Enlace) => void): void;
  /** Sin señal (sin conexión con el servicio) nadie puede entrar. */
  alCambiarSenal(f: (activa: boolean) => void): void;
  /** Esa identidad no puede volver a escribir en la sala. */
  vetar(identidad: string): void;
  /**
   * Deja dicho que la sala se cierra a propósito. Va antes que las despedidas: al recargar o cerrar la página
   * puede que no salga nada más.
   */
  marcarCierre(): void;
  cerrar(): void;
}

export interface Transport {
  /** Rechaza con un `FalloConexion`. */
  abrir(codigo: string): Promise<Anfitrionaje>;
  /** Rechaza con un `FalloConexion` o una `SalaEnPausa`. */
  unirse(codigo: string, corte: AbortSignal): Promise<Enlace>;
}

/** Además, permite seguir o retomar una sala. Es lo que hacen los transportes reales. */
export interface TransporteConRelevo extends Transport {
  /** Toma el mando de una sala sin anfitrión y trae su copia. Rechaza si no toca o si otro se adelantó. */
  tomar(codigo: string): Promise<{ anfitrionaje: Anfitrionaje; estado: string }>;
  /** La última sala de esta cuenta, si todavía se puede retomar. */
  guardada(): Promise<SalaGuardada | null>;
  /** Termina la sala guardada sin retomarla. */
  descartar(codigo: string): Promise<void>;
}
