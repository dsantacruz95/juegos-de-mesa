// El navegador del anfitrión tiene la única copia que decide.
import * as v from 'valibot';
import { largo, limpiarTexto } from '../../texto';
import { aleatorioHex, generarCodigo } from '../codigo';
import { pulsoPorDefecto, type Pulso } from '../pulso';
import type { Ubicacion } from '../ubicacion';
import type { Anfitrionaje, Enlace, FalloConexion, Transport } from '../transporte/tipos';
import {
  ESPERA_MS,
  GUARDAR_MS,
  HUECO_MS,
  type AccionDeSala,
  type Contexto,
  type DatosDeSala,
  type Destino,
  type JuegoDeSala,
  type TiposDeJuego,
} from './juego';
import {
  leerJson,
  MAX_HACIA_ANFITRION,
  SaludoSuelto,
  type DeAnfitrion,
  type MotivoRechazo,
  type Ping,
  type Saludo,
} from './mensajes';

export const PULSO_MS = 250;
export const SILENCIO_MS = 25_000;
export const SALUDO_MS = 5_000;
export const SIN_ASIENTO_MS = 60_000;
/** Desde aquí, el asiento de quien se fue de la sala de espera se cede si alguien lo necesita. */
export const LIBERAR_ASIENTO_MS = 30_000;
/** Al volver el anfitrión, lo que el juego espera quieto a los demás. */
export const REGRESO_MS = 15_000;
/** Mientras espera, cada cuánto corre y reparte los límites: basta para que los relojes se vean quietos. */
export const CADA_ESPERA_MS = 500;
export const MAX_SIN_ASIENTO = 6;
export const MAX_SIN_ASIENTO_POR_IDENTIDAD = 2;
/** Varias pestañas de un navegador comparten identidad, pero una sola no puede llenar la sala. */
export const MAX_ASIENTOS_POR_IDENTIDAD = 4;
export const MAX_MIRANDO_POR_IDENTIDAD = 2;
/** Tope de lo que se recuerda de quienes miraron; al llenarse se empieza de nuevo. */
const MAX_MIRONES = 100;
export const RAFAGA = 40;
export const POR_SEGUNDO = 20;
export const MAX_INVALIDOS = 3;
export const FALLOS_POR_IDENTIDAD = 3;
export const FALLOS_POR_SALA = 10;
export const BLOQUEO_MS = 60_000;
const INTENTOS_CODIGO = 4;

export interface OpcionesDeSala {
  transport: Transport;
  /** Null: el anfitrión dirige la sala sin asiento. */
  apodo: string | null;
  titulo: string;
  ubicacion: Ubicacion;
  clave?: string;
  enLobby: boolean;
  /** Reloj monótono. */
  ahora?: () => number;
  /** Reloj de pared, para notar que el equipo estuvo suspendido. */
  fecha?: () => number;
  azar: () => number;
  generarCodigo?: () => string;
  /** Por defecto, un Worker; si no lo hay, `setInterval`. */
  pulso?: Pulso;
}

export type FalloSala = 'apodo_invalido' | 'titulo_invalido' | 'clave_invalida';

export interface VistaDeSala<E> {
  estado: E;
  /** Sin señalización no pueden entrar jugadores nuevos. */
  senalActiva: boolean;
  /** Instante (reloj del anfitrión) hasta el que la clave está bloqueada por intentos. */
  claveBloqueadaHasta: number | null;
  terminada: 'cerrada' | 'suspendida' | null;
  /** Quienes estaban cuando el anfitrión se fue y aún no vuelven: el tiempo no corre hasta que lleguen. */
  faltan: readonly string[];
}

interface Conexion<V> {
  enlace: Enlace;
  jugadorId: string | null;
  /** Admitida sin asiento: recibe la vista pública. */
  mira: boolean;
  /** Lo último que se le envió, para mandarle solo lo que cambie. */
  enviada: V | null;
  saludo: boolean;
  creada: number;
  vista: number;
  fichas: number;
  relleno: number;
  invalidos: number;
  cerrada: boolean;
}

interface Asiento<V> {
  secreto: string;
  identidad: string;
  conexion: Conexion<V> | null;
  desconectadoDesde: number | null;
}

/** Devuelve el nombre ya limpio, o null si no cumple el largo. */
export function validarNombre(texto: string, maximo: number): string | null {
  const limpio = limpiarTexto(texto);
  return limpio && largo(limpio) <= maximo ? limpio : null;
}

export type Preparadas = Omit<OpcionesDeSala, 'clave'> & { clave: string | null };

const admitida = (conexion: Conexion<unknown>) => conexion.jugadorId !== null || conexion.mira;

/** Rechaza con un `FalloSala` o un `FalloConexion`. */
export async function abrirSala<T extends TiposDeJuego, S>(
  Sala: new (juego: JuegoDeSala<T>, anfitrionaje: Anfitrionaje, codigo: string, opciones: Preparadas) => S,
  juego: JuegoDeSala<T>,
  opciones: OpcionesDeSala,
): Promise<S> {
  const apodo = opciones.apodo === null ? null : validarNombre(opciones.apodo, 16);
  const titulo = validarNombre(opciones.titulo, 30);
  const clave = opciones.clave || null;
  if (apodo === null && opciones.apodo !== null) throw 'apodo_invalido' satisfies FalloSala;
  if (!titulo) throw 'titulo_invalido' satisfies FalloSala;
  if (clave !== null && (largo(clave) < 4 || clave.length > 32)) throw 'clave_invalida' satisfies FalloSala;

  const generar = opciones.generarCodigo ?? generarCodigo;
  for (let intento = 1; ; intento++) {
    const codigo = generar();
    try {
      const anfitrionaje = await opciones.transport.abrir(codigo);
      return new Sala(juego, anfitrionaje, codigo, { ...opciones, apodo, titulo, clave });
    } catch (fallo) {
      if ((fallo as FalloConexion) !== 'codigo_ocupado' || intento === INTENTOS_CODIGO) throw fallo;
    }
  }
}

export class AnfitrionDeSala<T extends TiposDeJuego> {
  readonly anfitrionId = aleatorioHex(8);
  private motor: T['estado'];
  private readonly conexiones = new Set<Conexion<T['vista']>>();
  private readonly asientos = new Map<string, Asiento<T['vista']>>();
  private readonly expulsados = new Set<string>();
  /** Secretos de quienes ya miraron: tras un corte vuelven aunque la entrada esté cerrada. */
  private readonly mirones = new Set<string>();
  private readonly observadores = new Set<(vista: VistaDeSala<T['vista']>) => void>();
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
  private terminada: VistaDeSala<unknown>['terminada'] = null;
  private cambios = 0;
  private difundido = '';
  private publica: T['vista'];
  private seq = 0;
  private readonly faltan = new Set<string>();
  private faltanHasta = 0;
  private sinSenalDesde = 0;
  /** Hasta dónde están corridos los límites de un juego detenido. */
  private quietoEn = 0;

  constructor(
    private readonly juego: JuegoDeSala<T>,
    private readonly anfitrionaje: Anfitrionaje,
    readonly codigo: string,
    private readonly opciones: Preparadas,
  ) {
    this.ahora = opciones.ahora ?? (() => performance.now());
    this.fecha = opciones.fecha ?? Date.now;
    this.azar = opciones.azar;
    this.ultimoPulso = this.ahora();
    this.ultimaFecha = this.fecha();
    this.motor = juego.crear();
    if (opciones.apodo !== null) this.actuar({ tipo: 'unir', jugadorId: this.anfitrionId, apodo: opciones.apodo });
    this.publica = this.vistaDe(null);
    anfitrionaje.alConectar((enlace) => this.conectar(enlace));
    anfitrionaje.alCambiarSenal((activa) => {
      this.senalActiva = activa;
      if (activa) {
        const ausencia = this.fecha() - this.sinSenalDesde;
        if (ausencia > GUARDAR_MS) return this.terminar('suspendida');
        this.descontarAusencia(ausencia);
        this.esperarRegreso(ausencia);
      } else {
        this.sinSenalDesde = this.fecha();
        this.anotarFaltan();
      }
      this.cambios++;
      this.publicar();
    });
    this.detenerPulso = (opciones.pulso ?? pulsoPorDefecto)(() => this.pulsar(), PULSO_MS);
  }

  // --- Acciones locales: no existen como mensajes, nadie puede pedirlas por la red ---

  iniciar() {
    // Empezar es no esperar a nadie de la partida anterior.
    this.faltan.clear();
    return this.ejecutarLocal({ tipo: 'iniciar' });
  }

  protected jugarLocal(accion: T['accion']) {
    return this.ejecutarLocal({ ...accion, jugadorId: this.anfitrionId });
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
      this.quitarAsiento(id);
      const conexion = suyo.conexion;
      if (conexion) {
        conexion.jugadorId = null;
        this.enviar(conexion, { tipo: 'fin', motivo: 'expulsado' });
        this.cerrarConexion(conexion);
      }
      this.actuar({ tipo: 'expulsar', jugadorId: id });
    }
    for (const conexion of [...this.conexiones]) {
      if (!conexion.mira || conexion.enlace.identidad !== asiento.identidad) continue;
      this.enviar(conexion, { tipo: 'fin', motivo: 'expulsado' });
      this.cerrarConexion(conexion);
    }
    this.publicar();
  }

  cerrarEntrada(cerrada: boolean): void {
    this.entradaAbierta = !cerrada;
    this.cambios++;
    this.publicar();
  }

  /** Reanuda el juego sin esperar a los que faltan. */
  seguir(): void {
    this.correrEspera();
    this.faltan.clear();
    this.cambios++;
    this.publicar();
  }

  cerrar(): void {
    this.terminar('cerrada');
  }

  // --- Lectura ---

  /** La vista del asiento del anfitrión: tampoco su pantalla recibe lo ajeno. */
  estado(): T['vista'] {
    return this.vistaDe(this.opciones.apodo === null ? null : this.anfitrionId);
  }

  vista(): VistaDeSala<T['vista']> {
    return {
      estado: this.estado(),
      senalActiva: this.senalActiva,
      claveBloqueadaHasta: this.bloqueoHasta > this.ahora() ? this.bloqueoHasta : null,
      terminada: this.terminada,
      faltan: this.senalActiva ? [...this.faltan] : [],
    };
  }

  /** La hora con la que se comparan los límites del estado. Con gente por volver, se queda quieta. */
  tiempoAnfitrion(): number {
    return this.faltan.size ? this.quietoEn : this.ahora();
  }

  observar(f: (vista: VistaDeSala<T['vista']>) => void): () => void {
    this.observadores.add(f);
    f(this.vista());
    return () => this.observadores.delete(f);
  }

  // --- Motor y difusión ---

  private vistaDe(para: Destino): T['vista'] {
    const sala: DatosDeSala = {
      codigo: this.codigo,
      titulo: this.opciones.titulo,
      ubicacion: this.opciones.ubicacion,
      conClave: this.opciones.clave !== null,
      enLobby: this.opciones.enLobby,
      entradaAbierta: this.entradaAbierta,
      anfitrionId: this.anfitrionId,
    };
    return this.juego.vista(this.motor, sala, para);
  }

  private contexto(): Contexto {
    return { ahora: this.ahora(), azar: this.azar, sinRed: !this.senalActiva || this.faltan.size > 0 };
  }

  // --- Regreso del anfitrión ---

  private anotarFaltan(): void {
    // Un plazo de una ausencia anterior no vale para esta.
    if (!this.faltan.size) {
      this.faltanHasta = 0;
      this.quietoEn = this.ahora();
    }
    for (const [id, asiento] of this.asientos) if (asiento.conexion) this.faltan.add(id);
  }

  /** Si los demás ya dejaron de esperar, el juego no sigue hasta que vuelvan o el anfitrión lo pida. */
  private esperarRegreso(ausencia: number): void {
    this.faltanHasta = Math.max(this.faltanHasta, this.ahora() + (ausencia < ESPERA_MS ? REGRESO_MS : Infinity));
  }

  private llego(jugadorId: string): void {
    if (!this.faltan.has(jugadorId)) return;
    // Con el último se sigue: los límites se corren hasta este instante.
    if (this.faltan.size === 1) this.correrEspera();
    this.faltan.delete(jugadorId);
    this.cambios++;
  }

  /** Con el juego detenido, los límites avanzan junto con el reloj. */
  private correrEspera(): void {
    const antes = this.motor.partida;
    this.motor = this.juego.avanzar(this.motor, { ...this.contexto(), sinRed: true });
    this.quietoEn = this.ahora();
    if (this.motor.partida !== antes) this.cambios++;
  }

  /** La ausencia del anfitrión no cuenta como ausencia de quienes ocupan un asiento. */
  private descontarAusencia(ms: number): void {
    const ahora = this.ahora();
    for (const [id, asiento] of this.asientos) {
      if (asiento.desconectadoDesde === null) continue;
      asiento.desconectadoDesde = this.faltan.has(id) ? ahora : Math.min(ahora, asiento.desconectadoDesde + ms);
    }
  }

  private actuar(accion: AccionDeSala | (T['accion'] & { jugadorId: string })) {
    const resultado = this.juego.aplicar(this.motor, accion, this.contexto());
    this.motor = resultado.estado;
    return resultado.negado;
  }

  private ejecutarLocal(accion: AccionDeSala | (T['accion'] & { jugadorId: string })) {
    if (this.terminada) return 'no_existe' as const;
    const negado = this.actuar(accion);
    this.publicar();
    return negado;
  }

  /** Difunde a cada admitido lo que cambió de su vista. */
  private publicar(salvo?: Conexion<T['vista']>): void {
    const marca = `${this.motor.version}:${this.cambios}`;
    if (marca === this.difundido) return;
    this.difundido = marca;
    const publica = this.vistaDe(null);
    let hayCambios = this.juego.diferencia(this.publica, publica) !== null;
    this.publica = publica;
    const envios: [Conexion<T['vista']>, T['cambio'] | null][] = [];
    for (const conexion of this.conexiones) {
      if (!admitida(conexion) || conexion === salvo) continue;
      const ahora = this.vistaDe(conexion.jugadorId);
      const cambio = this.juego.diferencia(conexion.enviada!, ahora);
      conexion.enviada = ahora;
      hayCambios ||= cambio !== null;
      envios.push([conexion, cambio]);
    }
    if (hayCambios) {
      // La secuencia es común: quien no tiene nada nuevo recibe solo el número.
      this.seq++;
      for (const [conexion, cambio] of envios) {
        this.enviar(conexion, { tipo: 'cambio', seq: this.seq, ...(cambio as T['cambio']) });
      }
    }
    const vista = this.vista();
    for (const observador of this.observadores) observador(vista);
  }

  private enviar(conexion: Conexion<T['vista']>, mensaje: DeAnfitrion<T>): void {
    conexion.enlace.enviar(JSON.stringify(mensaje));
  }

  // --- Conexiones ---

  private conectar(enlace: Enlace): void {
    const sinAsiento = [...this.conexiones].filter((c) => !admitida(c));
    const propias = sinAsiento.filter((c) => c.enlace.identidad === enlace.identidad).length;
    if (this.terminada || sinAsiento.length >= MAX_SIN_ASIENTO || propias >= MAX_SIN_ASIENTO_POR_IDENTIDAD) {
      return enlace.cerrar();
    }
    const ahora = this.ahora();
    const conexion: Conexion<T['vista']> = {
      enlace,
      jugadorId: null,
      mira: false,
      enviada: null,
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

  private cerrarConexion(conexion: Conexion<T['vista']>): void {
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

  private tomarFicha(conexion: Conexion<T['vista']>): boolean {
    const ahora = this.ahora();
    conexion.fichas = Math.min(RAFAGA, conexion.fichas + ((ahora - conexion.relleno) / 1000) * POR_SEGUNDO);
    conexion.relleno = ahora;
    if (conexion.fichas < 1) return false;
    conexion.fichas--;
    return true;
  }

  private invalido(conexion: Conexion<T['vista']>): void {
    if (++conexion.invalidos >= MAX_INVALIDOS) this.cerrarConexion(conexion);
  }

  private recibir(conexion: Conexion<T['vista']>, texto: string): void {
    if (conexion.cerrada) return;
    // Cada mensaje también mueve el reloj, por si el pulso está frenado.
    this.revisarReloj();
    if (this.terminada) return;
    if (!this.tomarFicha(conexion)) {
      this.cerrarConexion(conexion);
    } else {
      const dato = leerJson(texto, MAX_HACIA_ANFITRION);
      if (admitida(conexion)) this.atender(conexion, dato);
      else this.saludar(conexion, dato);
    }
    this.publicar();
  }

  private atender(conexion: Conexion<T['vista']>, dato: unknown): void {
    const leido = v.safeParse(this.juego.deAsiento, dato);
    if (!leido.success) return this.invalido(conexion);
    const mensaje = leido.output;
    const { jugadorId } = conexion;
    conexion.vista = this.ahora();
    if (jugadorId !== null) this.llego(jugadorId);
    switch (mensaje.tipo) {
      case 'hola':
        if (jugadorId !== null) return;
        // Quien mira se sienta con otro `hola`. Si no lo logró, pide mirar otra vez por la misma conexión.
        if ((mensaje as Saludo).mirar) this.darBienvenida(conexion);
        else this.saludar(conexion, dato);
        return;
      case 'ping':
        return this.enviar(conexion, { tipo: 'pong', t: (mensaje as Ping).t, ahora: this.ahora() });
      case 'salir': {
        this.cerrarConexion(conexion);
        if (jugadorId === null) return;
        this.actuar({ tipo: 'salir', jugadorId });
        if (!this.motor.jugadores.some((j) => j.id === jugadorId)) this.quitarAsiento(jugadorId);
        return;
      }
      default: {
        if (jugadorId === null) return this.invalido(conexion);
        // `jugadorId` sale del enlace, nunca del mensaje.
        const negado = this.actuar({ ...(mensaje as T['accion']), jugadorId });
        if (negado) this.enviar(conexion, { tipo: 'negado', accion: mensaje.tipo, motivo: negado });
      }
    }
  }

  // --- Entrada: versión, secreto, bloqueo, clave, entrada abierta, cupo y apodo ---

  private rechazar(conexion: Conexion<T['vista']>, motivo: MotivoRechazo, cerrar: boolean, esperaMs?: number): void {
    this.enviar(conexion, { tipo: 'rechazo', motivo: motivo as T['rechazo'], ...(esperaMs === undefined ? {} : { esperaMs }) });
    if (cerrar) this.cerrarConexion(conexion);
  }

  private saludar(conexion: Conexion<T['vista']>, dato: unknown): void {
    const suelto = v.safeParse(SaludoSuelto, dato);
    if (suelto.success && suelto.output.v !== this.juego.version) return this.rechazar(conexion, 'version', true);
    const leido = v.safeParse(this.juego.hola, dato);
    if (!leido.success) return this.invalido(conexion);
    const { apodo, secreto, clave, mirar } = leido.output;
    conexion.saludo = true;

    const conocido = [...this.asientos].find(([, asiento]) => asiento.secreto === secreto);
    if (conocido) return this.volverASentar(conexion, ...conocido);
    if (this.expulsados.has(secreto)) return this.rechazar(conexion, 'entrada_cerrada', true);
    if (this.opciones.clave !== null && !this.comprobarClave(conexion, clave)) return;
    if (!this.entradaAbierta && !(mirar && this.mirones.has(secreto))) {
      return this.rechazar(conexion, 'entrada_cerrada', true);
    }
    if (mirar) return this.ponerAMirar(conexion, secreto);
    if (this.motor.jugadores.length >= this.juego.maxJugadores) this.liberarAsiento(LIBERAR_ASIENTO_MS);
    if (this.motor.jugadores.length >= this.juego.maxJugadores) return this.rechazar(conexion, 'sala_llena', true);
    const suyos = [...this.asientos.values()].filter((a) => a.identidad === conexion.enlace.identidad);
    if (suyos.length >= MAX_ASIENTOS_POR_IDENTIDAD) return this.rechazar(conexion, 'muchos_asientos', true);

    const limpio = validarNombre(apodo, 16);
    if (!limpio) return this.rechazar(conexion, 'apodo_invalido', false);
    const igual = (a: string) => a.toLocaleLowerCase('es');
    if (this.motor.jugadores.some((j) => igual(j.apodo) === igual(limpio))) {
      return this.rechazar(conexion, 'apodo_usado', false);
    }

    const jugadorId = aleatorioHex(8);
    this.ocupar(conexion, jugadorId);
    const { identidad } = conexion.enlace;
    this.asientos.set(jugadorId, { secreto, identidad, conexion, desconectadoDesde: null });
    this.actuar({ tipo: 'unir', jugadorId, apodo: limpio });
    this.darBienvenida(conexion);
  }

  private ponerAMirar(conexion: Conexion<T['vista']>, secreto: string): void {
    const mirando = [...this.conexiones].filter((c) => c.mira);
    const propias = mirando.filter((c) => c.enlace.identidad === conexion.enlace.identidad).length;
    if (mirando.length >= this.juego.maxMirando || propias >= MAX_MIRANDO_POR_IDENTIDAD) {
      return this.rechazar(conexion, 'sin_lugar_para_mirar', true);
    }
    if (this.mirones.size >= MAX_MIRONES) this.mirones.clear();
    this.mirones.add(secreto);
    conexion.mira = true;
    conexion.vista = this.ahora();
    this.darBienvenida(conexion);
  }

  private ocupar(conexion: Conexion<T['vista']>, jugadorId: string): void {
    conexion.jugadorId = jugadorId;
    conexion.mira = false;
    conexion.vista = this.ahora();
    this.llego(jugadorId);
  }

  /** Tres fallos bloquean la identidad; diez por minuto, toda la sala. */
  private comprobarClave(conexion: Conexion<T['vista']>, clave: string | undefined): boolean {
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

  private volverASentar(conexion: Conexion<T['vista']>, jugadorId: string, asiento: Asiento<T['vista']>): void {
    const anterior = asiento.conexion;
    if (anterior) {
      anterior.jugadorId = null;
      this.enviar(anterior, { tipo: 'fin', motivo: 'abierto_en_otra_pestana' });
      this.cerrarConexion(anterior);
    }
    this.ocupar(conexion, jugadorId);
    asiento.conexion = conexion;
    asiento.identidad = conexion.enlace.identidad;
    asiento.desconectadoDesde = null;
    this.actuar({ tipo: 'conexion', jugadorId, conectado: true });
    this.darBienvenida(conexion);
  }

  private darBienvenida(conexion: Conexion<T['vista']>): void {
    this.publicar(conexion);
    const { jugadorId } = conexion;
    const estado = this.vistaDe(jugadorId);
    conexion.enviada = estado;
    this.enviar(conexion, { tipo: 'bienvenida', jugadorId, seq: this.seq, estado });
  }

  // --- Tiempo ---

  /** Nota suspensiones y aplica lo que venció en el juego. */
  private revisarReloj(): void {
    if (this.terminada) return;
    const fecha = this.fecha();
    const ausencia = fecha - this.ultimaFecha;
    const sinSenal = this.senalActiva ? 0 : fecha - this.sinSenalDesde;
    if (ausencia > GUARDAR_MS || sinSenal > GUARDAR_MS) return this.terminar('suspendida');
    this.ultimaFecha = fecha;
    if (ausencia > SILENCIO_MS) {
      this.anotarFaltan();
      this.esperarRegreso(ausencia);
      this.cambios++;
    }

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

    if (this.faltan.size && this.senalActiva && ahora >= this.faltanHasta) {
      this.correrEspera();
      this.faltan.clear();
      this.cambios++;
    }
    if (this.senalActiva && !this.faltan.size) this.motor = this.juego.avanzar(this.motor, this.contexto());
    else if (ahora - this.quietoEn >= CADA_ESPERA_MS) this.correrEspera();
    this.publicar();
  }

  private pulsar(): void {
    this.revisarReloj();
    if (this.terminada) return;
    const ahora = this.ahora();

    for (const conexion of [...this.conexiones]) {
      const edad = ahora - conexion.creada;
      const vencida = admitida(conexion)
        ? ahora - conexion.vista > SILENCIO_MS
        : edad > SIN_ASIENTO_MS || (!conexion.saludo && edad > SALUDO_MS);
      if (vencida) this.cerrarConexion(conexion);
    }

    // Sin señal no se sabe quién sigue ahí.
    if (this.senalActiva) while (this.liberarAsiento(ESPERA_MS));
    this.publicar();
  }

  /** Quita, fuera de una partida, a quien más tiempo lleva desconectado si pasa de `ms`. */
  private liberarAsiento(ms: number): boolean {
    const partida = this.motor.partida;
    if (partida && partida.fase !== 'finPartida') return false;
    const limite = this.ahora() - ms;
    const [mas] = [...this.asientos]
      .filter(([, a]) => a.desconectadoDesde !== null && a.desconectadoDesde <= limite)
      .sort(([, a], [, b]) => a.desconectadoDesde! - b.desconectadoDesde!);
    if (!mas) return false;
    this.quitarAsiento(mas[0]);
    this.actuar({ tipo: 'salir', jugadorId: mas[0] });
    return true;
  }

  private quitarAsiento(jugadorId: string): void {
    this.asientos.delete(jugadorId);
    this.llego(jugadorId);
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
    this.anfitrionaje.marcarCierre();
    for (const conexion of this.conexiones) {
      conexion.cerrada = true;
      if (admitida(conexion)) this.enviar(conexion, { tipo: 'fin', motivo: 'anfitrion_salio' });
      conexion.enlace.cerrar();
    }
    this.conexiones.clear();
    this.anfitrionaje.cerrar();
    const vista = this.vista();
    for (const observador of this.observadores) observador(vista);
  }
}
