// El navegador del anfitrión tiene la única copia que decide.
import * as v from 'valibot';
import {
  aplicar,
  avanzar,
  crearEstado,
  HUECO_MS,
  MAX_JUGADORES,
  type Accion,
  type EstadoJuego,
  type MotivoLocal,
  type MotivoNegado,
} from '../juegos/zas/motor';
import { largo, limpiarTexto } from '../texto';
import { diferencia } from './cambios';
import { aleatorioHex, generarCodigo } from './codigo';
import {
  Hola,
  leerJson,
  MAX_HACIA_ANFITRION,
  MensajeDeAsiento,
  SaludoSuelto,
  VERSION,
  type EstadoPublico,
  type MensajeServidor,
  type MotivoRechazo,
} from './mensajes';
import { pulsoPorDefecto, type Pulso } from './pulso';
import type { Ubicacion } from './ubicacion';
import type { Anfitrionaje, Enlace, FalloConexion, Transport } from './transporte/tipos';

export const PULSO_MS = 250;
export const SILENCIO_MS = 25_000;
export const SALUDO_MS = 5_000;
export const SIN_ASIENTO_MS = 60_000;
export const LIBERAR_ASIENTO_MS = 30_000;
export const SUSPENSION_MS = 20_000;
export const MAX_SIN_ASIENTO = 6;
export const MAX_SIN_ASIENTO_POR_IDENTIDAD = 2;
/** Varias pestañas de un navegador comparten identidad, pero una sola no puede llenar la sala. */
export const MAX_ASIENTOS_POR_IDENTIDAD = 4;
export const RAFAGA = 40;
export const POR_SEGUNDO = 20;
export const MAX_INVALIDOS = 3;
export const FALLOS_POR_IDENTIDAD = 3;
export const FALLOS_POR_SALA = 10;
export const BLOQUEO_MS = 60_000;
const INTENTOS_CODIGO = 4;

export interface OpcionesAnfitrion {
  transport: Transport;
  categorias: readonly string[];
  apodo: string;
  titulo: string;
  ubicacion: Ubicacion;
  clave?: string;
  enLobby: boolean;
  /** Reloj monótono. */
  ahora?: () => number;
  /** Reloj de pared, para notar que el equipo estuvo suspendido. */
  fecha?: () => number;
  azar?: () => number;
  generarCodigo?: () => string;
  /** Por defecto, un Worker; si no lo hay, `setInterval`. */
  pulso?: Pulso;
}

export type FalloSala = 'apodo_invalido' | 'titulo_invalido' | 'clave_invalida';

export interface VistaAnfitrion {
  estado: EstadoPublico;
  /** Sin señalización no pueden entrar jugadores nuevos. */
  senalActiva: boolean;
  /** Instante (reloj del anfitrión) hasta el que la clave está bloqueada por intentos. */
  claveBloqueadaHasta: number | null;
  terminada: 'cerrada' | 'suspendida' | null;
}

interface Conexion {
  enlace: Enlace;
  jugadorId: string | null;
  saludo: boolean;
  creada: number;
  vista: number;
  fichas: number;
  relleno: number;
  invalidos: number;
  cerrada: boolean;
}

interface Asiento {
  secreto: string;
  identidad: string;
  conexion: Conexion | null;
  desconectadoDesde: number | null;
}

/** Devuelve el nombre ya limpio, o null si no cumple el largo. */
export function validarNombre(texto: string, maximo: number): string | null {
  const limpio = limpiarTexto(texto);
  return limpio && largo(limpio) <= maximo ? limpio : null;
}

/** Rechaza con un `FalloSala` o un `FalloConexion`. */
export async function crearAnfitrion(opciones: OpcionesAnfitrion): Promise<Anfitrion> {
  const apodo = validarNombre(opciones.apodo, 16);
  const titulo = validarNombre(opciones.titulo, 30);
  const clave = opciones.clave || null;
  if (!apodo) throw 'apodo_invalido' satisfies FalloSala;
  if (!titulo) throw 'titulo_invalido' satisfies FalloSala;
  if (clave !== null && (largo(clave) < 4 || clave.length > 32)) throw 'clave_invalida' satisfies FalloSala;

  const generar = opciones.generarCodigo ?? generarCodigo;
  for (let intento = 1; ; intento++) {
    const codigo = generar();
    try {
      const anfitrionaje = await opciones.transport.abrir(codigo);
      return new Anfitrion(anfitrionaje, codigo, { ...opciones, apodo, titulo, clave });
    } catch (fallo) {
      if ((fallo as FalloConexion) !== 'codigo_ocupado' || intento === INTENTOS_CODIGO) throw fallo;
    }
  }
}

type Preparadas = Omit<OpcionesAnfitrion, 'clave'> & { clave: string | null };

export class Anfitrion {
  readonly anfitrionId = aleatorioHex(8);
  private motor: EstadoJuego;
  private readonly conexiones = new Set<Conexion>();
  private readonly asientos = new Map<string, Asiento>();
  private readonly expulsados = new Set<string>();
  private readonly observadores = new Set<(vista: VistaAnfitrion) => void>();
  private readonly ahora: () => number;
  private readonly fecha: () => number;
  private readonly azar: () => number;
  private readonly detenerPulso: () => void;
  private ultimoPulso: number;
  private ultimaFecha: number;
  private fallos: number[] = [];
  private readonly porIdentidad = new Map<string, { fallos: number[]; bloqueadaHasta: number }>();
  private bloqueoHasta = 0;
  private entradaAbierta = true;
  private senalActiva = true;
  private terminada: VistaAnfitrion['terminada'] = null;
  private cambios = 0;
  private difundido = '';
  private enviado: EstadoPublico;
  private seq = 0;

  constructor(
    private readonly anfitrionaje: Anfitrionaje,
    readonly codigo: string,
    private readonly opciones: Preparadas,
  ) {
    this.ahora = opciones.ahora ?? (() => performance.now());
    this.fecha = opciones.fecha ?? Date.now;
    this.azar = opciones.azar ?? Math.random;
    this.ultimoPulso = this.ahora();
    this.ultimaFecha = this.fecha();
    this.motor = crearEstado(opciones.categorias);
    this.actuar({ tipo: 'unir', jugadorId: this.anfitrionId, apodo: opciones.apodo });
    this.enviado = this.estado();
    anfitrionaje.alConectar((enlace) => this.conectar(enlace));
    anfitrionaje.alCambiarSenal((activa) => {
      this.senalActiva = activa;
      this.cambios++;
      this.publicar();
    });
    this.detenerPulso = (opciones.pulso ?? pulsoPorDefecto)(() => this.pulsar(), PULSO_MS);
  }

  // --- Acciones locales: no existen como mensajes, nadie puede pedirlas por la red ---

  iniciar(): MotivoNegado | MotivoLocal | null {
    return this.jugarLocal({ tipo: 'iniciar' });
  }

  jugar(turnoId: number, palabra: string) {
    return this.jugarLocal({ tipo: 'jugar', jugadorId: this.anfitrionId, turnoId, palabra });
  }

  impugnar(jugadaId: number) {
    return this.jugarLocal({ tipo: 'impugnar', jugadorId: this.anfitrionId, jugadaId });
  }

  votar(votoId: number, vale: boolean) {
    return this.jugarLocal({ tipo: 'votar', jugadorId: this.anfitrionId, votoId, vale });
  }

  expulsar(jugadorId: string): void {
    const asiento = this.asientos.get(jugadorId);
    if (this.terminada || !asiento) return;
    // Antes de cerrar ningún enlace, para que no pueda volver entre medias.
    this.anfitrionaje.vetar(asiento.identidad);
    // La identidad queda vetada: se van todos sus asientos.
    const suyos = [...this.asientos].filter(([, otro]) => otro.identidad === asiento.identidad);
    for (const [id, suyo] of suyos) {
      this.expulsados.add(suyo.secreto);
      this.asientos.delete(id);
      const conexion = suyo.conexion;
      if (conexion) {
        conexion.jugadorId = null;
        this.enviar(conexion, { tipo: 'fin', motivo: 'expulsado' });
        this.cerrarConexion(conexion);
      }
      this.actuar({ tipo: 'expulsar', jugadorId: id });
    }
    this.publicar();
  }

  cerrarEntrada(cerrada: boolean): void {
    this.entradaAbierta = !cerrada;
    this.cambios++;
    this.publicar();
  }

  cerrar(): void {
    this.terminar('cerrada');
  }

  // --- Lectura ---

  estado(): EstadoPublico {
    const { jugadores, partida, sucesos } = this.motor;
    return {
      codigo: this.codigo,
      titulo: this.opciones.titulo,
      ubicacion: this.opciones.ubicacion,
      conClave: this.opciones.clave !== null,
      enLobby: this.opciones.enLobby,
      entradaAbierta: this.entradaAbierta,
      anfitrionId: this.anfitrionId,
      jugadores,
      partida,
      sucesos,
    };
  }

  vista(): VistaAnfitrion {
    return {
      estado: this.estado(),
      senalActiva: this.senalActiva,
      claveBloqueadaHasta: this.bloqueoHasta > this.ahora() ? this.bloqueoHasta : null,
      terminada: this.terminada,
    };
  }

  /** La hora con la que se comparan los límites del estado. */
  tiempoAnfitrion(): number {
    return this.ahora();
  }

  observar(f: (vista: VistaAnfitrion) => void): () => void {
    this.observadores.add(f);
    f(this.vista());
    return () => this.observadores.delete(f);
  }

  // --- Motor y difusión ---

  private actuar(accion: Accion) {
    const resultado = aplicar(this.motor, accion, { ahora: this.ahora(), azar: this.azar });
    this.motor = resultado.estado;
    return resultado.negado;
  }

  private jugarLocal(accion: Accion) {
    if (this.terminada) return 'no_existe' as const;
    const negado = this.actuar(accion);
    this.publicar();
    return negado;
  }

  /** Difunde a los sentados lo que cambió. */
  private publicar(salvo?: Conexion): void {
    const marca = `${this.motor.version}:${this.cambios}`;
    if (marca === this.difundido) return;
    this.difundido = marca;
    const estado = this.estado();
    const cambio = diferencia(this.enviado, estado);
    this.enviado = estado;
    if (cambio) {
      this.seq++;
      const texto = JSON.stringify({ tipo: 'cambio', seq: this.seq, ...cambio } satisfies MensajeServidor);
      for (const conexion of this.conexiones) {
        if (conexion.jugadorId && conexion !== salvo) conexion.enlace.enviar(texto);
      }
    }
    const vista = this.vista();
    for (const observador of this.observadores) observador(vista);
  }

  private enviar(conexion: Conexion, mensaje: MensajeServidor): void {
    conexion.enlace.enviar(JSON.stringify(mensaje));
  }

  // --- Conexiones ---

  private conectar(enlace: Enlace): void {
    const sinAsiento = [...this.conexiones].filter((c) => !c.jugadorId);
    const propias = sinAsiento.filter((c) => c.enlace.identidad === enlace.identidad).length;
    if (this.terminada || sinAsiento.length >= MAX_SIN_ASIENTO || propias >= MAX_SIN_ASIENTO_POR_IDENTIDAD) {
      return enlace.cerrar();
    }
    const ahora = this.ahora();
    const conexion: Conexion = {
      enlace,
      jugadorId: null,
      saludo: false,
      creada: ahora,
      vista: ahora,
      fichas: RAFAGA,
      relleno: ahora,
      invalidos: 0,
      cerrada: false,
    };
    this.conexiones.add(conexion);
    enlace.alRecibir((texto) => this.recibir(conexion, texto));
    enlace.alCerrar(() => {
      this.cerrarConexion(conexion);
      this.publicar();
    });
  }

  private cerrarConexion(conexion: Conexion): void {
    if (conexion.cerrada) return;
    conexion.cerrada = true;
    this.conexiones.delete(conexion);
    conexion.enlace.cerrar();
    const jugadorId = conexion.jugadorId;
    const asiento = jugadorId ? this.asientos.get(jugadorId) : undefined;
    if (!jugadorId || asiento?.conexion !== conexion) return;
    asiento.conexion = null;
    asiento.desconectadoDesde = this.ahora();
    this.actuar({ tipo: 'conexion', jugadorId, conectado: false });
  }

  private tomarFicha(conexion: Conexion): boolean {
    const ahora = this.ahora();
    conexion.fichas = Math.min(RAFAGA, conexion.fichas + ((ahora - conexion.relleno) / 1000) * POR_SEGUNDO);
    conexion.relleno = ahora;
    if (conexion.fichas < 1) return false;
    conexion.fichas--;
    return true;
  }

  private invalido(conexion: Conexion): void {
    if (++conexion.invalidos >= MAX_INVALIDOS) this.cerrarConexion(conexion);
  }

  private recibir(conexion: Conexion, texto: string): void {
    if (conexion.cerrada) return;
    // Cada mensaje también mueve el reloj, por si el pulso está frenado.
    this.revisarReloj();
    if (this.terminada) return;
    if (!this.tomarFicha(conexion)) {
      this.cerrarConexion(conexion);
    } else {
      const dato = leerJson(texto, MAX_HACIA_ANFITRION);
      if (conexion.jugadorId) this.atender(conexion, conexion.jugadorId, dato);
      else this.saludar(conexion, dato);
    }
    this.publicar();
  }

  private atender(conexion: Conexion, jugadorId: string, dato: unknown): void {
    const leido = v.safeParse(MensajeDeAsiento, dato);
    if (!leido.success) return this.invalido(conexion);
    const mensaje = leido.output;
    conexion.vista = this.ahora();
    switch (mensaje.tipo) {
      case 'hola':
        return;
      case 'ping':
        return this.enviar(conexion, { tipo: 'pong', t: mensaje.t, ahora: this.ahora() });
      case 'salir': {
        this.cerrarConexion(conexion);
        this.actuar({ tipo: 'salir', jugadorId });
        if (!this.motor.jugadores.some((j) => j.id === jugadorId)) this.asientos.delete(jugadorId);
        return;
      }
      default: {
        // `jugadorId` sale del enlace, nunca del mensaje.
        const { tipo, ...datos } = mensaje;
        const negado = this.actuar({ tipo, ...datos, jugadorId } as Accion);
        if (negado) {
          this.enviar(conexion, { tipo: 'negado', accion: tipo, motivo: negado as MotivoNegado });
        }
      }
    }
  }

  // --- Entrada: versión, secreto, bloqueo, clave, entrada abierta, cupo y apodo ---

  private rechazar(conexion: Conexion, motivo: MotivoRechazo, cerrar: boolean, esperaMs?: number): void {
    this.enviar(conexion, { tipo: 'rechazo', motivo, ...(esperaMs === undefined ? {} : { esperaMs }) });
    if (cerrar) this.cerrarConexion(conexion);
  }

  private saludar(conexion: Conexion, dato: unknown): void {
    const suelto = v.safeParse(SaludoSuelto, dato);
    if (suelto.success && suelto.output.v !== VERSION) return this.rechazar(conexion, 'version', true);
    const leido = v.safeParse(Hola, dato);
    if (!leido.success) return this.invalido(conexion);
    const { apodo, secreto, clave } = leido.output;
    conexion.saludo = true;

    const conocido = [...this.asientos].find(([, asiento]) => asiento.secreto === secreto);
    if (conocido) return this.volverASentar(conexion, ...conocido);
    if (this.expulsados.has(secreto)) return this.rechazar(conexion, 'entrada_cerrada', true);
    if (this.opciones.clave !== null && !this.comprobarClave(conexion, clave)) return;
    if (!this.entradaAbierta) return this.rechazar(conexion, 'entrada_cerrada', true);
    if (this.motor.jugadores.length >= MAX_JUGADORES) return this.rechazar(conexion, 'sala_llena', true);
    const suyos = [...this.asientos.values()].filter((a) => a.identidad === conexion.enlace.identidad);
    if (suyos.length >= MAX_ASIENTOS_POR_IDENTIDAD) return this.rechazar(conexion, 'muchos_asientos', true);

    const limpio = validarNombre(apodo, 16);
    if (!limpio) return this.rechazar(conexion, 'apodo_invalido', false);
    const igual = (a: string) => a.toLocaleLowerCase('es');
    if (this.motor.jugadores.some((j) => igual(j.apodo) === igual(limpio))) {
      return this.rechazar(conexion, 'apodo_usado', false);
    }

    const jugadorId = aleatorioHex(8);
    conexion.jugadorId = jugadorId;
    conexion.vista = this.ahora();
    const { identidad } = conexion.enlace;
    this.asientos.set(jugadorId, { secreto, identidad, conexion, desconectadoDesde: null });
    this.actuar({ tipo: 'unir', jugadorId, apodo: limpio });
    this.darBienvenida(conexion, jugadorId);
  }

  /** Tres fallos bloquean la identidad; diez por minuto, toda la sala. */
  private comprobarClave(conexion: Conexion, clave: string | undefined): boolean {
    const ahora = this.ahora();
    const { identidad } = conexion.enlace;
    const propia = this.porIdentidad.get(identidad) ?? { fallos: [], bloqueadaHasta: 0 };
    const bloqueo = Math.max(this.bloqueoHasta, propia.bloqueadaHasta);
    if (ahora < bloqueo) {
      this.rechazar(conexion, 'clave_bloqueada', true, bloqueo - ahora);
      return false;
    }
    if (!clave) {
      this.rechazar(conexion, 'clave_requerida', false);
      return false;
    }
    if (clave === this.opciones.clave) return true;

    const reciente = (t: number) => ahora - t < BLOQUEO_MS;
    propia.fallos = [...propia.fallos.filter(reciente), ahora];
    this.porIdentidad.set(identidad, propia);
    const agotada = propia.fallos.length >= FALLOS_POR_IDENTIDAD;
    if (agotada) {
      propia.fallos = [];
      propia.bloqueadaHasta = ahora + BLOQUEO_MS;
    }
    this.fallos = [...this.fallos.filter(reciente), ahora];
    if (this.fallos.length >= FALLOS_POR_SALA) {
      this.fallos = [];
      this.bloqueoHasta = ahora + BLOQUEO_MS;
      this.cambios++;
      this.rechazar(conexion, 'clave_bloqueada', true, BLOQUEO_MS);
      return false;
    }
    this.rechazar(conexion, 'clave_incorrecta', agotada);
    return false;
  }

  private volverASentar(conexion: Conexion, jugadorId: string, asiento: Asiento): void {
    const anterior = asiento.conexion;
    if (anterior) {
      anterior.jugadorId = null;
      this.enviar(anterior, { tipo: 'fin', motivo: 'abierto_en_otra_pestana' });
      this.cerrarConexion(anterior);
    }
    conexion.jugadorId = jugadorId;
    conexion.vista = this.ahora();
    asiento.conexion = conexion;
    asiento.identidad = conexion.enlace.identidad;
    asiento.desconectadoDesde = null;
    this.actuar({ tipo: 'conexion', jugadorId, conectado: true });
    this.darBienvenida(conexion, jugadorId);
  }

  private darBienvenida(conexion: Conexion, jugadorId: string): void {
    this.publicar(conexion);
    this.enviar(conexion, { tipo: 'bienvenida', jugadorId, seq: this.seq, estado: this.estado() });
  }

  // --- Tiempo ---

  /** Nota suspensiones y aplica lo que venció en el juego. */
  private revisarReloj(): void {
    if (this.terminada) return;
    const fecha = this.fecha();
    if (fecha - this.ultimaFecha > SUSPENSION_MS) return this.terminar('suspendida');
    this.ultimaFecha = fecha;

    const ahora = this.ahora();
    const hueco = ahora - this.ultimoPulso;
    this.ultimoPulso = ahora;
    // Si el anfitrión estuvo dormido, nadie debe perder su enlace ni su asiento por eso.
    if (hueco > HUECO_MS) this.correrPlazos(hueco);

    // La pantalla debe enterarse de que el bloqueo venció.
    if (this.bloqueoHasta && ahora >= this.bloqueoHasta) {
      this.bloqueoHasta = 0;
      this.cambios++;
    }

    this.motor = avanzar(this.motor, ahora);
    this.publicar();
  }

  private pulsar(): void {
    this.revisarReloj();
    if (this.terminada) return;
    const ahora = this.ahora();

    for (const conexion of [...this.conexiones]) {
      const edad = ahora - conexion.creada;
      const vencida = conexion.jugadorId
        ? ahora - conexion.vista > SILENCIO_MS
        : edad > SIN_ASIENTO_MS || (!conexion.saludo && edad > SALUDO_MS);
      if (vencida) this.cerrarConexion(conexion);
    }

    const partida = this.motor.partida;
    if (!partida || partida.fase === 'finPartida') {
      for (const [jugadorId, asiento] of this.asientos) {
        if (asiento.desconectadoDesde === null || ahora - asiento.desconectadoDesde < LIBERAR_ASIENTO_MS) continue;
        this.asientos.delete(jugadorId);
        this.actuar({ tipo: 'salir', jugadorId });
      }
    }
    this.publicar();
  }

  private correrPlazos(ms: number): void {
    for (const conexion of this.conexiones) {
      conexion.creada += ms;
      conexion.vista += ms;
    }
    for (const asiento of this.asientos.values()) {
      if (asiento.desconectadoDesde !== null) asiento.desconectadoDesde += ms;
    }
  }

  private terminar(motivo: 'cerrada' | 'suspendida'): void {
    if (this.terminada) return;
    this.terminada = motivo;
    this.detenerPulso();
    for (const conexion of this.conexiones) {
      conexion.cerrada = true;
      if (conexion.jugadorId) this.enviar(conexion, { tipo: 'fin', motivo: 'anfitrion_salio' });
      conexion.enlace.cerrar();
    }
    this.conexiones.clear();
    this.anfitrionaje.cerrar();
    const vista = this.vista();
    for (const observador of this.observadores) observador(vista);
  }
}
