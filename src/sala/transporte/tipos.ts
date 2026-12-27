export type FalloConexion =
  | 'sala_inexistente'
  | 'codigo_ocupado'
  | 'senalizacion_caida'
  | 'sin_conexion'
  /** La sala existe pero rechaza a esta identidad. */
  | 'vetado';

/** La sala existe, pero quien la dirige se fue sin cerrarla. */
export interface SalaEnPausa {
  pausadaHace: number;
}

export interface Enlace {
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
