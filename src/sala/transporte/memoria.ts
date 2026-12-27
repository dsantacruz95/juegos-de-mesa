// Red en memoria para pruebas: entrega en orden, con retraso, duplicados y caídas.
import { GUARDAR_MS } from '../nucleo/juego';
import type { Anfitrionaje, Enlace, FalloConexion, SalaEnPausa, Transport } from './tipos';

export interface OpcionesRed {
  retraso?: () => number;
  duplicar?: () => boolean;
}

export interface TransporteMemoria extends Transport {
  /** Deja mudos los enlaces de este equipo sin avisar a nadie, como al perder la red. */
  caer(): void;
  /** Los equipos vuelven a conectar; los enlaces que quedaron mudos no reviven. */
  volver(): void;
  readonly identidad: string;
}

interface Equipo {
  identidad: string;
  caido: boolean;
  enlaces: Set<Extremo>;
}

interface Sala {
  equipo: Equipo;
  alConectar: ((e: Enlace) => void) | null;
  alSenal: ((activa: boolean) => void) | null;
  vetados: Set<string>;
  /** Desde cuándo el servicio sabe que su anfitrión no está. */
  caida: number | null;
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
    const equipo: Equipo = { identidad, caido: false, enlaces: new Set() };
    return {
      identidad,
      abrir: (codigo) => this.abrir(equipo, codigo),
      unirse: (codigo, corte) => this.unirse(equipo, codigo, corte),
      caer: () => {
        equipo.caido = true;
        for (const extremo of equipo.enlaces) extremo.mudo = extremo.otro.mudo = true;
      },
      volver: () => {
        equipo.caido = false;
      },
    };
  }

  private async abrir(equipo: Equipo, codigo: string): Promise<Anfitrionaje> {
    if (this.salas.has(codigo)) throw 'codigo_ocupado' satisfies FalloConexion;
    const sala: Sala = { equipo, alConectar: null, alSenal: null, vetados: new Set(), caida: null };
    this.salas.set(codigo, sala);
    return {
      marcarCierre: () => {},
      alConectar: (f) => (sala.alConectar = f),
      alCambiarSenal: (f) => (sala.alSenal = f),
      vetar: (identidad) => {
        sala.vetados.add(identidad);
        // Lo que escriba desde ahora se rechaza: sus enlaces quedan mudos hacia el anfitrión.
        for (const extremo of equipo.enlaces) {
          if (extremo.identidad === identidad) extremo.otro.mudo = true;
        }
      },
      cerrar: () => {
        if (this.salas.get(codigo) === sala) this.salas.delete(codigo);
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
          return fallar(pausadaHace >= GUARDAR_MS ? 'sala_inexistente' : { pausadaHace });
        }
        if (sala.vetados.has(equipo.identidad)) return fallar('vetado');
        // `identidad` es la del otro lado: el anfitrión ve la del invitado.
        const propio = new Extremo(this.opciones, sala.equipo.identidad);
        const remoto = new Extremo(this.opciones, equipo.identidad);
        propio.otro = remoto;
        remoto.otro = propio;
        equipo.enlaces.add(propio);
        sala.equipo.enlaces.add(remoto);
        sala.alConectar?.(remoto);
        resolver(propio);
      }, this.opciones.retraso?.() ?? 0);
    });
  }
}
