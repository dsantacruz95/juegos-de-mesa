// El navegador del anfitrión tiene la única copia que decide.
import * as v from 'valibot';
import { largo, limpiarTexto } from '../../texto';
import { aleatorioHex, generarCodigo } from '../codigo';
import { pulsoPorDefecto, type Pulso } from '../pulso';
import type { Ubicacion } from '../ubicacion';
import type { Anfitrionaje, Enlace, FalloConexion, Transport, TransporteConRelevo } from '../transporte/tipos';
import { huellaDeClave } from './clave';
import { esquemaDeCopia, MAX_COPIA, type CopiaDeSala } from './copia';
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
  ENTRE_EMOTES_EN_ANFITRION_MS,
  esEmote,
  fotoValida,
  leerJson,
  MAX_HACIA_ANFITRION,
  RitmoDeEmotes,
  SaludoSuelto,
  type DeAnfitrion,
  type Emote,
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
/** Tras tomar el mando, con la partida en curso, nadie se da aún por ausente: con la mesa llena tardan hasta 8 s. */
export const GRACIA_REGRESO_MS = 10_000;
/** Aunque nada cambie se guarda cada tanto: sin este latido, otro puede tomar el mando. */
export const LATIDO_MS = 15_000;
export const MAX_SIN_ASIENTO = 6;
export const MAX_SIN_ASIENTO_POR_IDENTIDAD = 2;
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
  /** La foto de Google de quien dirige. */
  foto?: string;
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
  /** Con `relevada` la sala sigue, dirigida desde otra página. */
  terminada: 'cerrada' | 'suspendida' | 'relevada' | null;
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
  /** El número del último cambio que se le envió. */
  seq: number;
  saludo: boolean;
  creada: number;
  vista: number;
  fichas: number;
  relleno: number;
  invalidos: number;
  cerrada: boolean;
}

/** Un asiento por cuenta: `identidad` es la cuenta. */
interface Asiento<V> {
  identidad: string;
  foto: string | undefined;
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
      const huella = clave === null ? null : huellaDeClave(codigo, clave);
      return new Sala(juego, anfitrionaje, codigo, { ...opciones, apodo, titulo, clave: huella });
    } catch (fallo) {
      if ((fallo as FalloConexion) !== 'codigo_ocupado' || intento === INTENTOS_CODIGO) throw fallo;
    }
  }
}

/** Sigue una sala cuyo anfitrión se fue. Rechaza si no toca, si otro se adelantó o si la copia no sirve. */
export async function tomarSala<T extends TiposDeJuego, S>(
  Sala: new (
    juego: JuegoDeSala<T>,
    anfitrionaje: Anfitrionaje,
    codigo: string,
    opciones: Preparadas,
    copia: CopiaDeSala<T['estado']>,
  ) => S,
  juego: JuegoDeSala<T>,
  codigo: string,
  opciones: Pick<OpcionesDeSala, 'foto' | 'azar' | 'ahora' | 'fecha' | 'pulso'> & { transport: TransporteConRelevo },
): Promise<S> {
  const { anfitrionaje, estado } = await opciones.transport.tomar(codigo);
  const leida = v.safeParse(esquemaDeCopia(juego), leerJson(estado, MAX_COPIA));
  if (!leida.success) {
    anfitrionaje.abandonar();
    throw 'sala_inexistente' satisfies FalloConexion;
  }
  const { titulo, ubicacion, clave, enLobby, asientos } = leida.output;
  // El apodo solo dice si esta cuenta juega.
  const apodo = asientos.some((a) => a.cuenta === anfitrionaje.identidad) ? '' : null;
  const preparadas = { ...opciones, titulo, ubicacion, clave, enLobby, apodo };
  return new Sala(juego, anfitrionaje, codigo, preparadas, leida.output);
}

export class AnfitrionDeSala<T extends TiposDeJuego> {
  readonly anfitrionId: string;
  private motor: T['estado'];
  private readonly conexiones = new Set<Conexion<T['vista']>>();
  private readonly asientos = new Map<string, Asiento<T['vista']>>();
  /** Cuentas expulsadas. */
  private readonly vetados = new Set<string>();
  /** Cuentas que ya miraron: tras un corte vuelven aunque la entrada esté cerrada. */
  private readonly mirones = new Set<string>();
  private foto: string | undefined;
  private guardadoEn = 0;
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
  /** Cuenta solo lo que cambia para todos: con ella empieza quien llega. */
  private seq = 0;
  private readonly faltan = new Set<string>();
  private faltanHasta = 0;
  /** Hasta cuándo se calla quiénes faltan: 0 sin gracia, infinito mientras no llega la señal. */
  private graciaHasta = 0;
  private sinSenalDesde = 0;
  private readonly oyentesDeEmotes = new Set<(de: string, n: number) => void>();
  /** Por asiento, para que reconectar no lo reinicie. */
  private readonly ritmos = new Map<string, RitmoDeEmotes>();
  /** Con el juego detenido, hasta dónde están corridos sus límites: ahí se ven quietos los relojes. */
  private quietoEn = 0;

  constructor(
    private readonly juego: JuegoDeSala<T>,
    private readonly anfitrionaje: Anfitrionaje,
    readonly codigo: string,
    private readonly opciones: Preparadas,
    copia?: CopiaDeSala<T['estado']>,
  ) {
    const reloj = opciones.ahora ?? (() => performance.now());
    // El reloj de la sala sigue donde quedó: mientras nadie la dirige, no corre.
    const desfase = copia ? copia.reloj - reloj() : 0;
    this.ahora = () => reloj() + desfase;
    this.fecha = opciones.fecha ?? Date.now;
    this.azar = opciones.azar;
    this.ultimoPulso = this.ahora();
    this.ultimaFecha = this.fecha();
    const propio = copia?.asientos.find((a) => a.cuenta === anfitrionaje.identidad);
    this.anfitrionId = propio?.id ?? copia?.anfitrionId ?? aleatorioHex(8);
    this.foto = fotoValida(opciones.foto) ?? propio?.foto;
    this.motor = copia?.motor ?? juego.crear();
    if (copia) this.recuperar(copia);
    else if (opciones.apodo !== null) this.actuar({ tipo: 'unir', jugadorId: this.anfitrionId, apodo: opciones.apodo });
    this.publica = this.vistaDe(null);
    anfitrionaje.alConectar((enlace) => this.conectar(enlace));
    anfitrionaje.alCambiarSenal((activa) => {
      this.senalActiva = activa;
      if (activa) {
        const ausencia = this.fecha() - this.sinSenalDesde;
        if (ausencia > GUARDAR_MS) return this.terminar('suspendida');
        this.descontarAusencia(ausencia);
        this.esperarRegreso(ausencia);
        if (this.graciaHasta === Infinity) this.graciaHasta = this.ahora() + GRACIA_REGRESO_MS;
        // Sin nadie a quien esperar, se sigue ya.
        if (!this.faltan.size) this.correrEspera();
      } else {
        this.sinSenalDesde = this.fecha();
        this.anotarFaltan();
      }
      this.cambios++;
      this.publicar();
    });
    anfitrionaje.alPerderMando(() => this.dejarMando());
    this.guardar();
    this.detenerPulso = (opciones.pulso ?? pulsoPorDefecto)(() => this.pulsar(), PULSO_MS);
  }

  // --- Copia ---

  private recuperar(copia: CopiaDeSala<T['estado']>): void {
    this.entradaAbierta = copia.entradaAbierta;
    for (const cuenta of copia.vetados) this.vetar(cuenta);
    for (const cuenta of copia.mirones) this.mirones.add(cuenta);
    // La señal llega cuando el transporte termina de recuperar la sala.
    this.senalActiva = false;
    this.sinSenalDesde = this.fecha();
    this.quietoEn = this.ahora();
    for (const { id, cuenta, foto } of copia.asientos) {
      const propio = id === this.anfitrionId;
      if (!propio) {
        this.asientos.set(id, { identidad: cuenta, foto, conexion: null, desconectadoDesde: this.ahora() });
      }
      const conectado = this.motor.jugadores.find((j) => j.id === id)?.conectado;
      // Quien dirigía hasta ahora se fue: a ese no se le espera.
      if (conectado && !propio && id !== copia.anfitrionId) this.faltan.add(id);
      // En plena partida, a quien se espera no se le marca desconectado hasta que acabe la gracia.
      if (this.faltan.has(id) && this.enJuego()) this.graciaHasta = Infinity;
      else if (conectado !== propio) this.actuar({ tipo: 'conexion', jugadorId: id, conectado: propio });
    }
    this.correrEspera();
  }

  private vetar(cuenta: string): void {
    this.vetados.add(cuenta);
    this.anfitrionaje.vetar(cuenta);
  }

  /** Lo que otro navegador necesita para seguir. */
  private guardar(): void {
    if (this.terminada) return;
    const { titulo, ubicacion, clave, enLobby, apodo } = this.opciones;
    const asientos = [...this.asientos].map(([id, a]) => ({ id, cuenta: a.identidad, foto: a.foto }));
    if (apodo !== null) asientos.push({ id: this.anfitrionId, cuenta: this.anfitrionaje.identidad, foto: this.foto });
    const copia: CopiaDeSala<T['estado']> = {
      v: this.juego.version,
      reloj: this.ahora(),
      titulo,
      ubicacion,
      clave,
      enLobby,
      entradaAbierta: this.entradaAbierta,
      anfitrionId: this.anfitrionId,
      asientos,
      vetados: [...this.vetados],
      mirones: [...this.mirones],
      motor: this.motor,
    };
    this.guardadoEn = this.ahora();
    this.anfitrionaje.guardar({
      estado: JSON.stringify(copia),
      sentados: asientos.map((a) => a.cuenta),
      relevo: this.juego.relevo(this.motor),
    });
  }

  /** Otra página dirige: esta suelta todo sin tocar la sala. */
  private dejarMando(): void {
    if (this.terminada) return;
    this.terminada = 'relevada';
    this.detenerPulso();
    for (const conexion of this.conexiones) conexion.cerrada = true;
    this.conexiones.clear();
    const vista = this.vista();
    for (const observador of this.observadores) observador(vista);
  }

  /** Deja de dirigir sin cerrar la sala, que queda en pausa para quien pueda seguirla. */
  abandonar(): void {
    if (this.terminada) return;
    this.anfitrionaje.abandonar();
    this.dejarMando();
  }

  // --- Acciones locales: no existen como mensajes, nadie puede pedirlas por la red ---

  iniciar() {
    // Empezar es no esperar a nadie de la partida anterior.
    this.faltan.clear();
    return this.ejecutarLocal({ tipo: 'iniciar' });
  }

  /** Sin señal, lo que se haga aquí se perdería si otro toma el mando. */
  protected get sinSenal(): boolean {
    return !this.senalActiva;
  }

  protected jugarLocal(accion: T['accion']) {
    return this.ejecutarLocal({ ...accion, jugadorId: this.anfitrionId });
  }

  expulsar(jugadorId: string): void {
    const asiento = this.asientos.get(jugadorId);
    if (this.terminada || !asiento) return;
    // Antes de cerrar ningún enlace, para que no pueda volver entre medias.
    this.vetar(asiento.identidad);
    this.quitarAsiento(jugadorId);
    const conexion = asiento.conexion;
    if (conexion) {
      conexion.jugadorId = null;
      this.enviar(conexion, { tipo: 'fin', motivo: 'expulsado' });
      this.cerrarConexion(conexion);
    }
    this.actuar({ tipo: 'expulsar', jugadorId });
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
    if (this.graciaHasta) this.acabarGracia();
    this.correrEspera();
    this.faltan.clear();
    this.cambios++;
    this.publicar();
  }

  cerrar(): void {
    this.terminar('cerrada');
  }

  // --- Emotes: no pasan por el motor, no se guardan ni van en la vista ---

  /** False si el ritmo no lo permite o esta pantalla no tiene asiento. */
  emotear(n: number): boolean {
    if (this.terminada || this.sinSenal || !esEmote(n, this.juego.emotes)) return false;
    if (!this.motor.jugadores.some((j) => j.id === this.anfitrionId)) return false;
    return this.repartirEmote(this.anfitrionId, n);
  }

  alEmote(f: (de: string, n: number) => void): () => void {
    this.oyentesDeEmotes.add(f);
    return () => this.oyentesDeEmotes.delete(f);
  }

  /** A todos menos a la conexión de donde vino. Lo que excede el ritmo se ignora. */
  private repartirEmote(de: string, n: number, origen?: Conexion<T['vista']>): boolean {
    const ritmo = this.ritmos.get(de) ?? new RitmoDeEmotes(ENTRE_EMOTES_EN_ANFITRION_MS);
    this.ritmos.set(de, ritmo);
    if (!ritmo.tomar(this.ahora())) return false;
    for (const conexion of this.conexiones) {
      if (admitida(conexion) && conexion !== origen) this.enviar(conexion, { tipo: 'emote', de, n });
    }
    for (const oyente of this.oyentesDeEmotes) oyente(de, n);
    return true;
  }

  // --- Lectura ---

  /** Todo lo que sabe esta pestaña. Solo para lo que un juego muestra a quien dirige: nunca se envía. */
  protected motorLocal(): T['estado'] {
    return this.motor;
  }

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
      faltan: this.senalActiva && !this.graciaHasta ? [...this.faltan] : [],
    };
  }

  /** Cuántos sostienen la sala, con este: los sentados y quienes miran. */
  navegadores(): number {
    return 1 + [...this.conexiones].filter(admitida).length;
  }

  /** La hora con la que se comparan los límites del estado. Con el juego detenido, se queda quieta. */
  tiempoAnfitrion(): number {
    return this.detenido() ? this.quietoEn : this.ahora();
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
      fotos: this.fotos(),
      quietoEn: this.detenido() && this.enJuego() ? this.quietoEn : null,
    };
    return this.juego.vista(this.motor, sala, para);
  }

  private fotos(): Record<string, string> {
    const fotos: Record<string, string> = {};
    for (const [id, asiento] of this.asientos) if (asiento.foto) fotos[id] = asiento.foto;
    if (this.opciones.apodo !== null && this.foto) fotos[this.anfitrionId] = this.foto;
    return fotos;
  }

  private enJuego(): boolean {
    const partida = this.motor.partida;
    return !!partida && partida.fase !== 'finPartida';
  }

  /** Sin señal o con gente por volver, el juego no avanza. */
  private detenido(): boolean {
    return !this.senalActiva || this.faltan.size > 0;
  }

  private contexto(): Contexto {
    return { ahora: this.ahora(), azar: this.azar, sinRed: this.detenido() };
  }

  // --- Regreso del anfitrión ---

  private anotarFaltan(): void {
    // Un plazo de una ausencia anterior no vale para esta.
    if (!this.faltan.size) this.faltanHasta = 0;
    for (const [id, asiento] of this.asientos) if (asiento.conexion) this.faltan.add(id);
    this.correrEspera();
  }

  /** Si los demás ya dejaron de esperar, el juego no sigue hasta que vuelvan o el anfitrión lo pida. */
  private esperarRegreso(ausencia: number): void {
    this.faltanHasta = Math.max(this.faltanHasta, this.ahora() + (ausencia < ESPERA_MS ? REGRESO_MS : Infinity));
  }

  /** Quien no volvió a tiempo pasa a estar desconectado, y ya se le puede nombrar. */
  private acabarGracia(): void {
    this.graciaHasta = 0;
    for (const id of this.faltan) {
      if (!this.asientos.get(id)?.conexion) this.actuar({ tipo: 'conexion', jugadorId: id, conectado: false });
    }
    this.cambios++;
  }

  private llego(jugadorId: string): void {
    if (!this.faltan.has(jugadorId)) return;
    // Con el último se sigue: los límites se corren hasta este instante.
    if (this.faltan.size === 1) this.correrEspera();
    this.faltan.delete(jugadorId);
    if (!this.faltan.size) this.graciaHasta = 0;
    this.cambios++;
  }

  /** Pone los límites al día con el reloj sin que nada venza. Basta al detenerse y al seguir. */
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
    const contexto = this.contexto();
    const resultado = this.juego.aplicar(this.motor, accion, contexto);
    this.motor = resultado.estado;
    // Detenido, cada acción corre los límites: el reloj quieto avanza con ellos.
    if (contexto.sinRed) this.quietoEn = contexto.ahora;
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
    // Antes de contarlo: nadie debe haber visto algo que la copia no tenga.
    this.guardar();
    const publica = this.vistaDe(null);
    if (this.juego.diferencia(this.publica, publica) !== null) this.seq++;
    this.publica = publica;
    for (const conexion of this.conexiones) {
      if (!admitida(conexion) || conexion === salvo) continue;
      const ahora = this.vistaDe(conexion.jugadorId);
      const cambio = this.juego.diferencia(conexion.enviada!, ahora);
      conexion.enviada = ahora;
      // A quien no le cambia nada no se le envía nada: ni siquiera se entera de que algo pasó.
      if (cambio) this.enviar(conexion, { tipo: 'cambio', seq: ++conexion.seq, ...cambio });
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
    if (this.terminada || sinAsiento.length >= (this.juego.maxSinAsiento ?? MAX_SIN_ASIENTO) || propias >= MAX_SIN_ASIENTO_POR_IDENTIDAD) {
      return enlace.cerrar();
    }
    const ahora = this.ahora();
    const conexion: Conexion<T['vista']> = {
      enlace,
      jugadorId: null,
      mira: false,
      enviada: null,
      seq: 0,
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
      case 'emote': {
        const { n } = mensaje as Emote;
        if (jugadorId === null || !esEmote(n, this.juego.emotes)) return this.invalido(conexion);
        this.repartirEmote(jugadorId, n, conexion);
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
    const { apodo, foto, clave, mirar } = leido.output;
    conexion.saludo = true;
    const cuenta = conexion.enlace.identidad;

    // La cuenta es el asiento: entrar desde otro equipo lo muda. Mirar no, y así otro equipo sirve de tablero.
    const conocido = mirar ? undefined : [...this.asientos].find(([, asiento]) => asiento.identidad === cuenta);
    if (conocido) return this.volverASentar(conexion, ...conocido, foto);
    if (this.vetados.has(cuenta)) return this.rechazar(conexion, 'entrada_cerrada', true);
    if (this.opciones.clave !== null && !this.comprobarClave(conexion, clave)) return;
    if (!this.entradaAbierta && !(mirar && this.mirones.has(cuenta))) {
      return this.rechazar(conexion, 'entrada_cerrada', true);
    }
    if (mirar) return this.ponerAMirar(conexion, cuenta);
    if (this.motor.jugadores.length >= this.juego.maxJugadores) this.liberarAsiento(LIBERAR_ASIENTO_MS);
    if (this.motor.jugadores.length >= this.juego.maxJugadores) return this.rechazar(conexion, 'sala_llena', true);
    // Esta cuenta ya juega desde la pantalla que dirige.
    if (this.opciones.apodo !== null && cuenta === this.anfitrionaje.identidad) {
      return this.rechazar(conexion, 'muchos_asientos', true);
    }

    const limpio = validarNombre(apodo, 16);
    if (!limpio) return this.rechazar(conexion, 'apodo_invalido', false);
    const igual = (a: string) => a.toLocaleLowerCase('es');
    if (this.motor.jugadores.some((j) => igual(j.apodo) === igual(limpio))) {
      return this.rechazar(conexion, 'apodo_usado', false);
    }

    const jugadorId = aleatorioHex(8);
    this.ocupar(conexion, jugadorId);
    this.asientos.set(jugadorId, { identidad: cuenta, foto, conexion, desconectadoDesde: null });
    this.actuar({ tipo: 'unir', jugadorId, apodo: limpio });
    this.darBienvenida(conexion);
  }

  private ponerAMirar(conexion: Conexion<T['vista']>, cuenta: string): void {
    const mirando = [...this.conexiones].filter((c) => c.mira);
    const propias = mirando.filter((c) => c.enlace.identidad === conexion.enlace.identidad).length;
    if (mirando.length >= this.juego.maxMirando || propias >= MAX_MIRANDO_POR_IDENTIDAD) {
      return this.rechazar(conexion, 'sin_lugar_para_mirar', true);
    }
    if (this.mirones.size >= MAX_MIRONES) this.mirones.clear();
    this.mirones.add(cuenta);
    conexion.mira = true;
    conexion.vista = this.ahora();
    this.guardar();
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
    // `clave` y la guardada son huellas.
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

  private volverASentar(
    conexion: Conexion<T['vista']>,
    jugadorId: string,
    asiento: Asiento<T['vista']>,
    foto: string | undefined,
  ): void {
    if (foto && foto !== asiento.foto) {
      asiento.foto = foto;
      this.cambios++;
    }
    const anterior = asiento.conexion;
    if (anterior) {
      anterior.jugadorId = null;
      this.enviar(anterior, { tipo: 'fin', motivo: 'abierto_en_otra_pestana' });
      this.cerrarConexion(anterior);
    }
    this.ocupar(conexion, jugadorId);
    asiento.conexion = conexion;
    asiento.desconectadoDesde = null;
    this.actuar({ tipo: 'conexion', jugadorId, conectado: true });
    this.darBienvenida(conexion);
  }

  private darBienvenida(conexion: Conexion<T['vista']>): void {
    this.publicar(conexion);
    const { jugadorId } = conexion;
    const estado = this.vistaDe(jugadorId);
    conexion.enviada = estado;
    conexion.seq = this.seq;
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

    if (this.graciaHasta && this.senalActiva && ahora >= this.graciaHasta) this.acabarGracia();
    if (this.faltan.size && this.senalActiva && ahora >= this.faltanHasta) {
      this.correrEspera();
      this.faltan.clear();
      this.cambios++;
    }
    if (!this.detenido()) this.motor = this.juego.avanzar(this.motor, this.contexto());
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
    if (ahora - this.guardadoEn >= LATIDO_MS) this.guardar();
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
