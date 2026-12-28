import * as v from 'valibot';
import { aleatorioHex } from '../codigo';
import { RelojRemoto } from '../reloj';
import type { Enlace, FalloConexion, SalaEnPausa, Transport } from '../transporte/tipos';
import { huellaDeClave } from './clave';
import { ESPERA_MS, type JuegoDeSala, type JugadorDeSala, type TiposDeJuego } from './juego';
import {
  esEmote,
  fotoValida,
  leerJson,
  MAX_HACIA_CLIENTE,
  RitmoDeEmotes,
  type DeAnfitrion,
  type Emote,
  type MotivoFin,
  type Ping,
  type Saludo,
  type Salir,
} from './mensajes';

export const PING_MS = 10_000;
export const SIN_RESPUESTA_MS = 25_000;
/** Al entrar y al volver, tres ping seguidos para estimar pronto el reloj. */
const PINGS_SEGUIDOS = 3;
const ENTRE_PINGS_MS = 1_000;
export const PLAZO_CONEXION_MS = 20_000;
/** Un intento colgado no debe gastar todo el plazo de reconexión. */
export const PLAZO_INTENTO_MS = 8_000;
const ENTRE_INTENTOS_MS = 2_000;
/** Después de los primeros se insiste con más calma. */
const INTENTOS_SEGUIDOS = 10;
const ENTRE_INTENTOS_LENTOS_MS = 5_000;
/** Lo que se deja al anfitrión para volver, por ejemplo de una recarga, antes de relevarlo. Las reglas piden 4 s. */
export const GRACIA_MS = 5_000;
/** Los candidatos se turnan para no chocar. */
export const ENTRE_CANDIDATOS_MS = 1_500;
/** Un anfitrión congelado puede seguir conectado sin contestar. Es lo que piden las reglas, y un poco más. */
export const CONGELADO_MS = 46_000;
/** Si el servidor no dejó tomar el mando, se espera antes de volver a pedirlo. */
const ENTRE_TOMAS_MS = 5_000;
/** Con la conexión hecha, el anfitrión responde enseguida; si no, es que salió. */
const SIN_SALUDO_MS = 3_000;
const PULSO_MS = 500;
const MAX_INVALIDOS = 3;

export type JuegoDelCliente<T extends TiposDeJuego> = Pick<
  JuegoDeSala<T>,
  'version' | 'deAnfitrion' | 'aplicarCambio' | 'emotes'
>;

export interface OpcionesDeCliente {
  transport: Transport;
  codigo: string;
  apodo: string;
  /** La foto de Google de la cuenta. El asiento lo da la cuenta, no hay nada que guardar para volver. */
  foto?: string;
  clave?: string;
  /** Entrar sin asiento, solo a mirar. */
  mirar?: boolean;
  /** Esta cuenta ya estuvo sentada en la sala. */
  conAsiento?: boolean;
  /** Toma el mando de la sala y devuelve quien la dirige. Sin esto, solo espera. */
  dirigir?: () => Promise<Dirigida>;
  ahora?: () => number;
}

/** El anfitrión que devuelve `dirigir`. */
export interface Dirigida {
  abandonar(): void;
}

export interface VistaDeCliente<T extends TiposDeJuego> {
  situacion: 'conectando' | 'rechazado' | 'dentro' | 'reconectando' | 'terminado';
  estado: T['vista'] | null;
  jugadorId: string | null;
  rechazo: { motivo: T['rechazo']; esperaMs?: number } | null;
  /** Con `terminado`: por qué. Si `fin` y `fallo` son null, la persona salió. */
  fin: MotivoFin | 'sin_respuesta' | null;
  fallo: FalloConexion | null;
  /** Desde cuándo (`Date.now`) la sala está sin quien la dirija, si se sabe. Sigue puesto al dejar de esperar. */
  ausenteDesde: number | null;
  /** Se puede ofrecer tomar el mando con `dirigir()`. */
  puedeDirigir: boolean;
  /** Sin asiento, se pidió el mando y el servidor no lo dio: ya no se ofrece. */
  sinMando: boolean;
  /** Esta página dirige ahora la sala: el cliente terminó. */
  anfitrion: Dirigida | null;
}

export class ClienteDeSala<T extends TiposDeJuego> {
  /** Distingue un cliente de otro; no viaja. */
  readonly id = aleatorioHex(8);
  private actual: VistaDeCliente<T> = {
    situacion: 'conectando',
    estado: null,
    jugadorId: null,
    rechazo: null,
    fin: null,
    fallo: null,
    ausenteDesde: null,
    puedeDirigir: false,
    sinMando: false,
    anfitrion: null,
  };
  private apodo: string;
  private clave: string | undefined;
  private mirar: boolean;
  private enlace: Enlace | null = null;
  private corte: AbortController | null = null;
  private espera: ReturnType<typeof setTimeout> | undefined;
  private readonly pulso: ReturnType<typeof setInterval>;
  private readonly reloj = new RelojRemoto();
  private readonly ahora: () => number;
  private readonly observadores = new Set<(vista: VistaDeCliente<T>) => void>();
  private readonly avisos = new Set<(accion: T['accion']['tipo'], motivo: T['negado']) => void>();
  private readonly oyentesDeEmotes = new Set<(de: string, n: number) => void>();
  private readonly ritmo = new RitmoDeEmotes();
  private ultimoRecibido = 0;
  /** Lo último que dijo el anfitrión, aunque el enlace sea otro. */
  private ultimoOido = 0;
  private tomando = false;
  private noAntesDe = 0;
  private ultimoPing = 0;
  private rapidos = 0;
  private ultimoPulso: number;
  private plazo = 0;
  private seq = 0;
  private invalidos = 0;
  private intentos = 0;

  constructor(
    private readonly juego: JuegoDelCliente<T>,
    private readonly opciones: OpcionesDeCliente,
  ) {
    this.ahora = opciones.ahora ?? (() => performance.now());
    this.apodo = opciones.apodo;
    this.clave = opciones.clave;
    this.mirar = opciones.mirar ?? false;
    this.ultimoPulso = this.ultimoOido = this.ahora();
    this.pulso = setInterval(() => this.pulsar(), PULSO_MS);
    this.conectar();
  }

  vista(): VistaDeCliente<T> {
    return this.actual;
  }

  observar(f: (vista: VistaDeCliente<T>) => void): () => void {
    this.observadores.add(f);
    f(this.actual);
    return () => this.observadores.delete(f);
  }

  alNegado(f: (accion: T['accion']['tipo'], motivo: T['negado']) => void): () => void {
    this.avisos.add(f);
    return () => this.avisos.delete(f);
  }

  /** False si el ritmo no lo permite o no tiene asiento. El propio se ve al instante: no vuelve por la red. */
  emotear(n: number): boolean {
    const { situacion, jugadorId } = this.actual;
    if (situacion !== 'dentro' || jugadorId === null || !esEmote(n, this.juego.emotes)) return false;
    if (!this.ritmo.tomar(this.ahora())) return false;
    this.enviar({ tipo: 'emote', n });
    for (const oyente of this.oyentesDeEmotes) oyente(jugadorId, n);
    return true;
  }

  alEmote(f: (de: string, n: number) => void): () => void {
    this.oyentesDeEmotes.add(f);
    return () => this.oyentesDeEmotes.delete(f);
  }

  /** La hora estimada del anfitrión, con la que se comparan los límites del estado. */
  tiempoAnfitrion(): number {
    const quietoEn = (this.actual.estado as { quietoEn?: number | null } | null)?.quietoEn;
    return quietoEn ?? this.ahora() + this.reloj.diferencia();
  }

  /** Corrige el apodo o la clave después de un rechazo. */
  reintentarEntrada({ apodo, clave, mirar }: { apodo?: string; clave?: string; mirar?: boolean }): void {
    if (this.actual.situacion !== 'rechazado') return;
    this.apodo = apodo ?? this.apodo;
    this.clave = clave ?? this.clave;
    this.mirar = mirar ?? this.mirar;
    this.cambiar({ situacion: 'conectando', rechazo: null });
    if (this.enlace) this.saludar();
    else this.conectar();
  }

  /** Quien está mirando pide un asiento. Llega una bienvenida nueva o un rechazo. */
  sentarse(apodo: string): void {
    if (this.actual.situacion !== 'dentro' || this.actual.jugadorId !== null) return;
    this.apodo = apodo;
    this.mirar = false;
    this.saludar();
  }

  salir(): void {
    if (this.actual.situacion === 'dentro') this.enviar({ tipo: 'salir' });
    this.terminar({});
  }

  /** La pantalla lo llama al volver de segundo plano. */
  alVolver(): void {
    this.reloj.limpiar();
    const { situacion } = this.actual;
    if (situacion === 'reconectando') this.plazo = this.ahora() + ESPERA_MS;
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
    const limite = reconectando ? PLAZO_INTENTO_MS : PLAZO_CONEXION_MS;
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
      (fallo: FalloConexion | SalaEnPausa) => {
        clearTimeout(cortar);
        if (this.corte !== corte || this.actual.situacion === 'terminado') return;
        this.corte = null;
        if (typeof fallo === 'object' && 'pausadaHace' in fallo) return this.esperarAnfitrion(fallo);
        if (!reconectando || fallo === 'vetado' || fallo === 'sin_cuenta') return this.terminar({ fallo });
        if (fallo === 'sala_inexistente') return this.terminar({ fin: 'anfitrion_salio' });
        // Puede ser la red de este equipo: se insiste hasta el plazo.
        this.cambiar({ ausenteDesde: null });
        this.reintentar();
      },
    );
  }

  private reintentar(): void {
    const espera = ++this.intentos > INTENTOS_SEGUIDOS ? ENTRE_INTENTOS_LENTOS_MS : ENTRE_INTENTOS_MS;
    this.espera = setTimeout(() => this.conectar(), espera);
  }

  private esperarAnfitrion({ pausadaHace, mia, relevo }: SalaEnPausa): void {
    this.plazo = this.ahora() + ESPERA_MS - pausadaHace;
    const puede = !this.mirar && !this.actual.sinMando && !!this.opciones.dirigir;
    // Quien llega a su propia sala la retoma al instante. Si ya estaba dentro, puede ser un corte breve del otro
    // equipo de su cuenta: espera como los demás.
    const retoma = mia && !this.actual.estado;
    // Los demás, en su turno y solo si el juego lo permite: en la sala de espera nadie releva. Antes de la
    // gracia las reglas no dejan tomar el mando, así que tampoco se pregunta.
    const falta = retoma ? 0 : GRACIA_MS + (relevo === 'solo' ? this.puesto() * ENTRE_CANDIDATOS_MS : 0) - pausadaHace;
    this.cambiar({
      situacion: 'reconectando',
      ausenteDesde: Date.now() - pausadaHace,
      puedeDirigir: puede && !retoma && relevo === 'pide' && falta <= 0,
    });
    if (puede && (retoma || relevo !== null)) {
      if (falta <= 0 && (retoma || relevo === 'solo') && this.puedeIntentar()) return void this.dirigir();
      if (falta > 0 && falta < ENTRE_INTENTOS_MS) return void (this.espera = setTimeout(() => this.conectar(), falta));
    }
    if (pausadaHace >= ESPERA_MS) this.terminar({ fin: 'sin_respuesta' });
    else this.reintentar();
  }

  /** El enlace se abre, pero nadie contesta. */
  private esperarCongelado(): void {
    const mudo = this.ahora() - this.ultimoOido;
    if (this.actual.ausenteDesde === null) this.cambiar({ ausenteDesde: Date.now() - mudo });
    const relevo = !this.mirar && !this.actual.sinMando && this.opciones.dirigir ? this.enlace?.relevo : null;
    if (!relevo || mudo < CONGELADO_MS + this.puesto() * ENTRE_CANDIDATOS_MS) return;
    if (relevo === 'solo') {
      if (this.puedeIntentar()) void this.dirigir();
    } else if (!this.actual.puedeDirigir) this.cambiar({ puedeDirigir: true });
  }

  /** Cuántos conectados van antes en la lista. */
  private puesto(): number {
    const { estado, jugadorId } = this.actual;
    const sala = estado as { jugadores: JugadorDeSala[]; anfitrionId: string } | null;
    const candidatos = sala?.jugadores.filter((j) => j.conectado && j.id !== sala.anfitrionId) ?? [];
    return Math.max(0, candidatos.findIndex((j) => j.id === jugadorId));
  }

  /** Solo una página a la vista toma el mando: oculta, el sistema la congelaría enseguida. */
  private puedeIntentar(): boolean {
    return !this.tomando && !globalThis.document?.hidden && this.ahora() >= this.noAntesDe;
  }

  /** Toma el mando. Si no se puede, porque otro se adelantó o no tiene asiento, sigue esperando. */
  async dirigir(): Promise<void> {
    const { dirigir } = this.opciones;
    if (!dirigir || this.tomando || this.actual.situacion === 'terminado' || globalThis.document?.hidden) return;
    this.tomando = true;
    this.soltar();
    const ofrecido = this.actual.puedeDirigir;
    try {
      const anfitrion = await dirigir();
      // Quien se fue mientras tanto no puede quedarse dirigiendo sin pantalla.
      if ((this.actual.situacion as string) === 'terminado') anfitrion.abandonar();
      else this.terminar({ anfitrion });
    } catch {
      this.noAntesDe = this.ahora() + ENTRE_TOMAS_MS;
      if ((this.actual.situacion as string) === 'terminado') return;
      const { jugadorId } = this.actual;
      if (ofrecido && jugadorId === null && !this.opciones.conAsiento) this.cambiar({ puedeDirigir: false, sinMando: true });
      this.reintentar();
    } finally {
      this.tomando = false;
    }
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
      this.plazo = this.ahora() + ESPERA_MS;
      this.cambiar({ situacion: 'reconectando' });
      this.conectar();
    } else {
      this.soltar();
      this.reintentar();
    }
  }

  private pulsar(): void {
    const ahora = this.ahora();
    const dormido = ahora - this.ultimoPulso > 2_000;
    this.ultimoPulso = ahora;
    const { situacion } = this.actual;
    if (dormido) return this.alVolver();
    // El margen da tiempo al último intento: el anfitrión pudo volver justo al final.
    if (situacion === 'reconectando' && ahora >= this.plazo + ENTRE_INTENTOS_LENTOS_MS) return this.terminar({ fin: 'sin_respuesta' });
    if (situacion === 'rechazado') return;
    const callado = this.enlace ? ahora - this.ultimoRecibido : 0;
    if (callado > SIN_RESPUESTA_MS) return this.reconectar();
    if (situacion !== 'dentro') {
      if (callado > SIN_SALUDO_MS) this.esperarCongelado();
      return;
    }
    if (ahora - this.ultimoPing >= (this.rapidos > 0 ? ENTRE_PINGS_MS : PING_MS)) this.ping();
  }

  private terminar(motivo: Pick<Partial<VistaDeCliente<T>>, 'fin' | 'fallo' | 'anfitrion'>): void {
    if (this.actual.situacion === 'terminado') return;
    clearInterval(this.pulso);
    this.cambiar({ situacion: 'terminado', ...motivo });
    this.soltar();
  }

  // --- Mensajes ---

  private enviar(mensaje: (Saludo & { v: number }) | Ping | Salir | Emote | T['accion']): void {
    this.enlace?.enviar(JSON.stringify(mensaje));
  }

  protected accion(mensaje: T['accion']): void {
    if (this.actual.situacion === 'dentro') this.enviar(mensaje);
  }

  private saludar(): void {
    this.ultimoRecibido = this.ahora();
    const foto = fotoValida(this.opciones.foto);
    this.enviar({
      tipo: 'hola',
      v: this.juego.version,
      apodo: this.apodo,
      ...(foto ? { foto } : {}),
      ...(this.clave ? { clave: huellaDeClave(this.opciones.codigo, this.clave) } : {}),
      ...(this.mirar ? { mirar: true as const } : {}),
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
    const leido = v.safeParse(this.juego.deAnfitrion, leerJson(texto, MAX_HACIA_CLIENTE));
    if (!leido.success) {
      if (++this.invalidos >= MAX_INVALIDOS) this.reconectar();
      return;
    }
    const mensaje = leido.output;
    this.ultimoRecibido = this.ultimoOido = this.ahora();
    switch (mensaje.tipo) {
      case 'bienvenida':
        this.seq = mensaje.seq;
        this.intentos = 0;
        // El reloj del anfitrión pudo detenerse mientras no estaba.
        this.reloj.limpiar();
        this.cambiar({
          situacion: 'dentro',
          jugadorId: mensaje.jugadorId,
          estado: mensaje.estado,
          rechazo: null,
          ausenteDesde: null,
          puedeDirigir: false,
          sinMando: false,
        });
        return this.pingSeguidos();
      case 'cambio': {
        const { tipo: _tipo, seq, ...cambio } = mensaje as Extract<DeAnfitrion<T>, { tipo: 'cambio' }>;
        const { situacion, estado } = this.actual;
        if (situacion !== 'dentro' || !estado || seq <= this.seq) return;
        // Con un salto en la secuencia se reconecta, y llega el estado completo.
        const nuevo = seq === this.seq + 1 ? this.juego.aplicarCambio(estado, cambio as T['cambio']) : null;
        if (!nuevo) return this.reconectar();
        this.seq = seq;
        return this.cambiar({ estado: nuevo });
      }
      case 'rechazo':
        return this.cambiar({
          situacion: 'rechazado',
          estado: null,
          jugadorId: null,
          ausenteDesde: null,
          rechazo: { motivo: mensaje.motivo, esperaMs: mensaje.esperaMs },
        });
      case 'emote':
        for (const oyente of this.oyentesDeEmotes) oyente(mensaje.de, mensaje.n);
        return;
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

  private cambiar(parcial: Partial<VistaDeCliente<T>>): void {
    this.actual = { ...this.actual, ...parcial };
    for (const observador of this.observadores) observador(this.actual);
  }
}
