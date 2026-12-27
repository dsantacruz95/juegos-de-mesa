// Red en memoria para pruebas: entrega en orden, con retraso, duplicados y caídas.
import { GUARDAR_MS } from '../nucleo/juego';
import type { Anfitrionaje, Copia, Enlace, FalloConexion, SalaEnPausa, TransporteConRelevo } from './tipos';

/** Las esperas que piden las reglas para que otro tome el mando. */
const CAIDA_MINIMA_MS = 4_000;
const SIN_GUARDAR_MS = 45_000;

export interface OpcionesRed {
  retraso?: () => number;
  duplicar?: () => boolean;
}

export interface TransporteMemoria extends TransporteConRelevo {
  /** Deja mudos los enlaces de este equipo sin avisar a nadie, como al perder la red. */
  caer(): void;
  /** Los equipos vuelven a conectar; los enlaces que quedaron mudos no reviven. */
  volver(): void;
  /** El sistema congela la pestaña con la conexión abierta: no contesta ni guarda, y la sala no lo nota. */
  congelar(): void;
  descongelar(): void;
  readonly identidad: string;
}

interface Equipo {
  identidad: string;
  caido: boolean;
  congelado: boolean;
  enlaces: Set<Extremo>;
  /** Avisos que llegaron mientras estaba congelado. */
  pendientes: (() => void)[];
}

interface Sala {
  equipo: Equipo;
  alConectar: ((e: Enlace) => void) | null;
  alSenal: ((activa: boolean) => void) | null;
  vetados: Set<string>;
  /** Desde cuándo el servicio sabe que su anfitrión no está. */
  caida: number | null;
  /** Cambia cada vez que alguien toma el mando. */
  mando: number;
  copia: Copia | null;
  guardadaEn: number;
  alPerder: (() => void) | null;
}

class Extremo implements Enlace {
  otro!: Extremo;
  mudo = false;
  private cerrado = false;
  private ultimaEntrega = 0;
  private recibir: ((texto: string) => void) | null = null;
  private cierre: (() => void) | null = null;

  constructor(
    private readonly opciones: OpcionesRed,
    readonly identidad: string,
  ) {}

  enviar(texto: string): void {
    if (this.cerrado || this.mudo) return;
    const veces = this.opciones.duplicar?.() ? 2 : 1;
    for (let i = 0; i < veces; i++) {
      this.programar(() => {
        if (!this.otro.cerrado && !this.mudo) this.otro.recibir?.(texto);
      });
    }
  }

  alRecibir(f: (texto: string) => void): void {
    this.recibir = f;
  }

  alCerrar(f: () => void): void {
    this.cierre = f;
  }

  cerrar(): void {
    if (this.cerrado) return;
    this.cerrado = true;
    if (this.mudo) return;
    this.programar(() => {
      if (this.otro.cerrado) return;
      this.otro.cerrado = true;
      this.otro.cierre?.();
    });
  }

  /** Se cierra para los dos lados sin que nadie lo pida. */
  cortar(): void {
    for (const lado of [this as Extremo, this.otro]) {
      if (lado.cerrado) continue;
      lado.cerrado = true;
      lado.cierre?.();
    }
  }

  private programar(entrega: () => void): void {
    const ahora = Date.now();
    this.ultimaEntrega = Math.max(this.ultimaEntrega, ahora + (this.opciones.retraso?.() ?? 0));
    setTimeout(entrega, this.ultimaEntrega - ahora);
  }
}

export class RedMemoria {
  private equipos = 0;
  private readonly salas = new Map<string, Sala>();

  constructor(private readonly opciones: OpcionesRed = {}) {}

  cambiarSenal(codigo: string, activa: boolean): void {
    this.salas.get(codigo)?.alSenal?.(activa);
  }

  /** El servicio nota que el anfitrión se fue, o que volvió. */
  ausentar(codigo: string, ausente: boolean): void {
    const sala = this.salas.get(codigo)!;
    sala.caida = ausente ? Date.now() : null;
    this.cambiarSenal(codigo, !ausente);
    if (ausente) for (const extremo of sala.equipo.enlaces) extremo.cortar();
  }

  /** Un equipo por llamada; con la misma identidad simulan pestañas de un navegador. */
  transporte(identidad = `equipo-${++this.equipos}`): TransporteMemoria {
    const equipo: Equipo = { identidad, caido: false, congelado: false, enlaces: new Set(), pendientes: [] };
    const mudos = (mudo: boolean) => {
      for (const extremo of equipo.enlaces) extremo.mudo = extremo.otro.mudo = mudo;
    };
    return {
      identidad,
      abrir: (codigo) => this.abrir(equipo, codigo),
      unirse: (codigo, corte) => this.unirse(equipo, codigo, corte),
      tomar: async (codigo) => this.tomar(equipo, codigo),
      guardada: async () => {
        const [codigo, sala] =
          [...this.salas].reverse().find(([, s]) => s.equipo.identidad === identidad && s.copia) ?? [];
        if (!sala) return null;
        const hasta = sala.caida === null ? null : sala.caida + GUARDAR_MS;
        return hasta !== null && hasta <= Date.now() ? null : { codigo: codigo!, hasta };
      },
      descartar: async (codigo) => {
        const sala = this.salas.get(codigo);
        if (sala?.equipo.identidad !== identidad) return;
        this.salas.delete(codigo);
        this.perderMando(sala);
      },
      congelar: () => {
        equipo.congelado = true;
        mudos(true);
      },
      descongelar: () => {
        equipo.congelado = false;
        mudos(false);
        for (const aviso of equipo.pendientes.splice(0)) aviso();
      },
      caer: () => {
        equipo.caido = true;
        mudos(true);
      },
      volver: () => {
        equipo.caido = false;
      },
    };
  }

  private async abrir(equipo: Equipo, codigo: string): Promise<Anfitrionaje> {
    if (this.salas.has(codigo)) throw 'codigo_ocupado' satisfies FalloConexion;
    const sala: Sala = {
      equipo,
      alConectar: null,
      alSenal: null,
      vetados: new Set(),
      caida: null,
      mando: 0,
      copia: null,
      guardadaEn: 0,
      alPerder: null,
    };
    this.salas.set(codigo, sala);
    return this.dirigir(equipo, codigo, sala);
  }

  private perderMando(sala: Sala): void {
    const { equipo, alPerder } = sala;
    if (!alPerder) return;
    if (equipo.congelado || equipo.caido) equipo.pendientes.push(alPerder);
    else alPerder();
  }

  /** Lo mismo que permiten las reglas de Firebase. */
  private tomar(equipo: Equipo, codigo: string): { anfitrionaje: Anfitrionaje; estado: string } {
    const sala = this.salas.get(codigo);
    const copia = sala?.copia;
    if (!sala || !copia) throw 'sala_inexistente' satisfies FalloConexion;
    const caidaHace = sala.caida === null ? null : Date.now() - sala.caida;
    const libre =
      caidaHace === null
        ? Date.now() - sala.guardadaEn > SIN_GUARDAR_MS
        : caidaHace > CAIDA_MINIMA_MS && caidaHace < GUARDAR_MS;
    const sentado = copia.sentados.includes(equipo.identidad);
    if (sala.equipo.identidad !== equipo.identidad && !(copia.relevo && sentado && libre)) {
      throw 'senalizacion_caida' satisfies FalloConexion;
    }
    this.perderMando(sala);
    for (const extremo of sala.equipo.enlaces) extremo.cortar();
    sala.equipo.enlaces.clear();
    Object.assign(sala, { equipo, caida: Date.now(), mando: sala.mando + 1, alConectar: null, alSenal: null, alPerder: null });
    const anfitrionaje = this.dirigir(equipo, codigo, sala);
    const mando = sala.mando;
    setTimeout(() => {
      if (this.salas.get(codigo) === sala && sala.mando === mando) this.ausentar(codigo, false);
    }, this.opciones.retraso?.() ?? 0);
    return { anfitrionaje, estado: copia.estado };
  }

  private dirigir(equipo: Equipo, codigo: string, sala: Sala): Anfitrionaje {
    const mando = sala.mando;
    const vigente = () => this.salas.get(codigo) === sala && sala.mando === mando;
    return {
      identidad: equipo.identidad,
      guardar: (copia) => {
        if (!vigente() || sala.caida !== null || equipo.caido || equipo.congelado) return;
        sala.copia = copia;
        sala.guardadaEn = Date.now();
      },
      alPerderMando: (f) => (sala.alPerder = f),
      abandonar: () => {
        if (vigente()) this.ausentar(codigo, true);
      },
      marcarCierre: () => {},
      alConectar: (f) => (sala.alConectar = f),
      alCambiarSenal: (f) => (sala.alSenal = f),
      vetar: (identidad) => {
        if (!vigente()) return;
        sala.vetados.add(identidad);
        // Lo que escriba desde ahora se rechaza: sus enlaces quedan mudos hacia el anfitrión.
        for (const extremo of equipo.enlaces) {
          if (extremo.identidad === identidad) extremo.otro.mudo = true;
        }
      },
      cerrar: () => {
        if (vigente()) this.salas.delete(codigo);
      },
    };
  }

  private unirse(equipo: Equipo, codigo: string, corte: AbortSignal): Promise<Enlace> {
    return new Promise((resolver, rechazar) => {
      const fallar = (fallo: FalloConexion | SalaEnPausa) => rechazar(fallo);
      if (corte.aborted) return fallar('sin_conexion');
      corte.addEventListener('abort', () => fallar('sin_conexion'));
      setTimeout(() => {
        const sala = this.salas.get(codigo);
        if (corte.aborted || equipo.caido || sala?.equipo.caido) return; // queda esperando el corte
        if (!sala) return fallar('sala_inexistente');
        if (sala.caida !== null) {
          const pausadaHace = Date.now() - sala.caida;
          if (pausadaHace >= GUARDAR_MS) return fallar('sala_inexistente');
          const mia = sala.equipo.identidad === equipo.identidad;
          return fallar({ pausadaHace, mia, relevo: sala.copia?.relevo ?? null });
        }
        if (sala.vetados.has(equipo.identidad)) return fallar('vetado');
        // `identidad` es la del otro lado: el anfitrión ve la del invitado.
        const propio = Object.assign(new Extremo(this.opciones, sala.equipo.identidad), {
          relevo: sala.copia?.relevo ?? null,
        });
        const remoto = new Extremo(this.opciones, equipo.identidad);
        propio.otro = remoto;
        remoto.otro = propio;
        equipo.enlaces.add(propio);
        sala.equipo.enlaces.add(remoto);
        // El enlace con un anfitrión congelado se abre, pero nada llega.
        if (sala.equipo.congelado) propio.mudo = remoto.mudo = true;
        else sala.alConectar?.(remoto);
        resolver(propio);
      }, this.opciones.retraso?.() ?? 0);
    });
  }
}
