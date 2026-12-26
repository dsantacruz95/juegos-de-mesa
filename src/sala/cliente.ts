import * as v from 'valibot';
import type { MotivoNegado } from '../juegos/zas/motor';
import { aplicarCambio } from './cambios';
import { aleatorioHex } from './codigo';
import {
  leerJson,
  MAX_HACIA_CLIENTE,
  MensajeAnfitrion,
  VERSION,
  type AccionNegada,
  type EstadoPublico,
  type MensajeCliente,
  type MotivoFin,
  type MotivoRechazo,
} from './mensajes';
import { RelojRemoto } from './reloj';
import type { Enlace, FalloConexion, Transport } from './transporte/tipos';

export const PING_MS = 10_000;
export const SIN_RESPUESTA_MS = 25_000;
/** Al entrar y al volver, tres ping seguidos para estimar pronto el reloj. */
const PINGS_SEGUIDOS = 3;
const ENTRE_PINGS_MS = 1_000;
export const REINTENTO_MS = 20_000;
export const PLAZO_CONEXION_MS = 20_000;
/** Un intento colgado no debe gastar todo el plazo de reconexión. */
export const PLAZO_INTENTO_MS = 8_000;
const ENTRE_INTENTOS_MS = 2_000;
const PULSO_MS = 500;
const MAX_INVALIDOS = 3;

export interface OpcionesCliente {
  transport: Transport;
  codigo: string;
  apodo: string;
  /** El guardado de una visita anterior, para volver al mismo asiento. */
  secreto?: string;
  clave?: string;
  ahora?: () => number;
}

export interface VistaCliente {
  situacion: 'conectando' | 'rechazado' | 'dentro' | 'reconectando' | 'terminado';
  estado: EstadoPublico | null;
  jugadorId: string | null;
  rechazo: { motivo: MotivoRechazo; esperaMs?: number } | null;
  /** Con `terminado`: por qué. Si `fin` y `fallo` son null, la persona salió. */
  fin: MotivoFin | 'sin_respuesta' | null;
  fallo: FalloConexion | null;
}

export class Cliente {
  readonly secreto: string;
  private actual: VistaCliente = {
    situacion: 'conectando',
    estado: null,
    jugadorId: null,
    rechazo: null,
    fin: null,
    fallo: null,
  };
  private apodo: string;
  private clave: string | undefined;
  private enlace: Enlace | null = null;
  private corte: AbortController | null = null;
  private espera: ReturnType<typeof setTimeout> | undefined;
  private readonly pulso: ReturnType<typeof setInterval>;
  private readonly reloj = new RelojRemoto();
  private readonly ahora: () => number;
  private readonly observadores = new Set<(vista: VistaCliente) => void>();
  private readonly avisos = new Set<(accion: AccionNegada, motivo: MotivoNegado) => void>();
  private ultimoRecibido = 0;
  private ultimoPing = 0;
  private rapidos = 0;
  private ultimoPulso: number;
  private plazo = 0;
  private seq = 0;
  private invalidos = 0;

  constructor(private readonly opciones: OpcionesCliente) {
    this.ahora = opciones.ahora ?? (() => performance.now());
    this.secreto = opciones.secreto ?? aleatorioHex(16);
    this.apodo = opciones.apodo;
    this.clave = opciones.clave;
    this.ultimoPulso = this.ahora();
    this.pulso = setInterval(() => this.pulsar(), PULSO_MS);
    this.conectar();
  }

  vista(): VistaCliente {
    return this.actual;
  }

  observar(f: (vista: VistaCliente) => void): () => void {
    this.observadores.add(f);
    f(this.actual);
    return () => this.observadores.delete(f);
  }

  alNegado(f: (accion: AccionNegada, motivo: MotivoNegado) => void): () => void {
    this.avisos.add(f);
    return () => this.avisos.delete(f);
  }

  /** La hora estimada del anfitrión, con la que se comparan los límites del estado. */
  tiempoAnfitrion(): number {
    return this.ahora() + this.reloj.diferencia();
  }

  /** Corrige el apodo o la clave después de un rechazo. */
  reintentarEntrada({ apodo, clave }: { apodo?: string; clave?: string }): void {
    if (this.actual.situacion !== 'rechazado') return;
    this.apodo = apodo ?? this.apodo;
    this.clave = clave ?? this.clave;
    this.cambiar({ situacion: 'conectando', rechazo: null });
    if (this.enlace) this.saludar();
    else this.conectar();
  }

  jugar(turnoId: number, palabra: string): void {
    this.accion({ tipo: 'jugar', turnoId, palabra });
  }

  impugnar(jugadaId: number): void {
    this.accion({ tipo: 'impugnar', jugadaId });
  }

  votar(votoId: number, vale: boolean): void {
    this.accion({ tipo: 'votar', votoId, vale });
  }

  salir(): void {
    if (this.actual.situacion === 'dentro') this.enviar({ tipo: 'salir' });
    this.terminar({});
  }

  /** La pantalla lo llama al volver de segundo plano. */
  alVolver(): void {
    this.reloj.limpiar();
    const { situacion } = this.actual;
    if (situacion === 'reconectando') this.plazo = this.ahora() + REINTENTO_MS;
    if (situacion !== 'dentro') return;
    if (this.ahora() - this.ultimoRecibido > SIN_RESPUESTA_MS) this.reconectar();
    else this.pingSeguidos();
  }

  // --- Conexión ---

  private conectar(): void {
    this.soltar();
    const corte = new AbortController();
    this.corte = corte;
    const reconectando = this.actual.situacion === 'reconectando';
    const limite = reconectando
      ? Math.max(0, Math.min(PLAZO_INTENTO_MS, this.plazo - this.ahora()))
      : PLAZO_CONEXION_MS;
    const cortar = setTimeout(() => corte.abort(), limite);

    this.opciones.transport.unirse(this.opciones.codigo, corte.signal).then(
      (enlace) => {
        clearTimeout(cortar);
        if (this.corte !== corte || this.actual.situacion === 'terminado') return enlace.cerrar();
        this.corte = null;
        this.enlace = enlace;
        this.seq = 0;
        this.invalidos = 0;
        this.ultimoRecibido = this.ahora();
        enlace.alRecibir((texto) => {
          if (this.enlace === enlace) this.recibir(texto);
        });
        enlace.alCerrar(() => {
          if (this.enlace !== enlace) return;
          this.enlace = null;
          // Tras un rechazo se espera a que la persona corrija; no se reconecta solo.
          if (this.actual.situacion !== 'rechazado') this.reconectar();
        });
        this.saludar();
      },
      (fallo: FalloConexion) => {
        clearTimeout(cortar);
        if (this.corte !== corte || this.actual.situacion === 'terminado') return;
        this.corte = null;
        if (!reconectando) return this.terminar({ fallo });
        // El anfitrión puede estar recuperando la señalización: se insiste hasta el plazo.
        this.espera = setTimeout(() => this.conectar(), ENTRE_INTENTOS_MS);
      },
    );
  }

  private soltar(): void {
    clearTimeout(this.espera);
    this.corte?.abort();
    this.corte = null;
    this.enlace?.cerrar();
    this.enlace = null;
  }

  private reconectar(): void {
    if (this.actual.situacion !== 'reconectando') {
      this.plazo = this.ahora() + REINTENTO_MS;
      this.cambiar({ situacion: 'reconectando' });
      this.conectar();
    } else {
      this.soltar();
      this.espera = setTimeout(() => this.conectar(), ENTRE_INTENTOS_MS);
    }
  }

  private pulsar(): void {
    const ahora = this.ahora();
    const dormido = ahora - this.ultimoPulso > 2_000;
    this.ultimoPulso = ahora;
    const { situacion } = this.actual;
    if (dormido) return this.alVolver();
    if (situacion === 'reconectando' && ahora >= this.plazo) return this.terminar({ fin: 'sin_respuesta' });
    if (situacion === 'rechazado') return;
    if (this.enlace && ahora - this.ultimoRecibido > SIN_RESPUESTA_MS) return this.reconectar();
    if (situacion !== 'dentro') return;
    if (ahora - this.ultimoPing >= (this.rapidos > 0 ? ENTRE_PINGS_MS : PING_MS)) this.ping();
  }

  private terminar(motivo: Pick<Partial<VistaCliente>, 'fin' | 'fallo'>): void {
    if (this.actual.situacion === 'terminado') return;
    clearInterval(this.pulso);
    this.cambiar({ situacion: 'terminado', ...motivo });
    this.soltar();
  }

  // --- Mensajes ---

  private enviar(mensaje: MensajeCliente): void {
    this.enlace?.enviar(JSON.stringify(mensaje));
  }

  private accion(mensaje: MensajeCliente): void {
    if (this.actual.situacion === 'dentro') this.enviar(mensaje);
  }

  private saludar(): void {
    this.ultimoRecibido = this.ahora();
    this.enviar({
      tipo: 'hola',
      v: VERSION,
      apodo: this.apodo,
      secreto: this.secreto,
      ...(this.clave ? { clave: this.clave } : {}),
    });
  }

  private pingSeguidos(): void {
    this.rapidos = PINGS_SEGUIDOS;
    this.ping();
  }

  private ping(): void {
    this.rapidos--;
    this.ultimoPing = this.ahora();
    this.enviar({ tipo: 'ping', t: this.ultimoPing });
  }

  private recibir(texto: string): void {
    const leido = v.safeParse(MensajeAnfitrion, leerJson(texto, MAX_HACIA_CLIENTE));
    if (!leido.success) {
      if (++this.invalidos >= MAX_INVALIDOS) this.reconectar();
      return;
    }
    const mensaje = leido.output;
    this.ultimoRecibido = this.ahora();
    switch (mensaje.tipo) {
      case 'bienvenida':
        this.seq = mensaje.seq;
        this.cambiar({ situacion: 'dentro', jugadorId: mensaje.jugadorId, estado: mensaje.estado, rechazo: null });
        return this.pingSeguidos();
      case 'cambio': {
        const { tipo: _tipo, seq, ...cambio } = mensaje;
        const { situacion, estado } = this.actual;
        if (situacion !== 'dentro' || !estado || seq <= this.seq) return;
        // Con un salto en la secuencia se reconecta, y llega el estado completo.
        const nuevo = seq === this.seq + 1 ? aplicarCambio(estado, cambio) : null;
        if (!nuevo) return this.reconectar();
        this.seq = seq;
        return this.cambiar({ estado: nuevo });
      }
      case 'rechazo':
        return this.cambiar({
          situacion: 'rechazado',
          estado: null,
          jugadorId: null,
          rechazo: { motivo: mensaje.motivo, esperaMs: mensaje.esperaMs },
        });
      case 'negado':
        for (const aviso of this.avisos) aviso(mensaje.accion, mensaje.motivo);
        return;
      case 'pong':
        this.reloj.muestra(mensaje.t, mensaje.ahora, this.ahora());
        return;
      case 'fin':
        return this.terminar({ fin: mensaje.motivo });
    }
  }

  private cambiar(parcial: Partial<VistaCliente>): void {
    this.actual = { ...this.actual, ...parcial };
    for (const observador of this.observadores) observador(this.actual);
  }
}
