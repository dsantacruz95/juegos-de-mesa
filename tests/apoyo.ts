import { CATEGORIAS } from '../src/juegos/zas/categorias';
import {
  aplicar,
  avanzar,
  crearEstado,
  LETRAS,
  type Accion,
  type EstadoJuego,
  type Jugada,
  type Partida,
  type Resultado,
} from '../src/juegos/zas/motor';

/** Generador con semilla (mulberry32). */
export function semilla(n: number): () => number {
  let a = n >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const NOMBRES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

/** Mesa de pruebas: jugadores A, B, C…; con azar 0 empieza siempre A. */
export class Mesa {
  estado: EstadoJuego = crearEstado(CATEGORIAS);
  t = 0;
  private palabras = 0;

  constructor(jugadores: number, iniciar = true) {
    for (const id of NOMBRES.slice(0, jugadores)) this.hacer({ tipo: 'unir', jugadorId: id, apodo: id });
    if (iniciar) {
      this.hacer({ tipo: 'iniciar' });
      this.pasar(3_000);
    }
  }

  get p(): Partida {
    if (!this.estado.partida) throw new Error('No hay partida');
    return this.estado.partida;
  }

  probar(accion: Accion): Resultado['negado'] {
    const resultado = aplicar(this.estado, accion, { ahora: this.t, azar: () => 0 });
    this.estado = resultado.estado;
    return resultado.negado;
  }

  hacer(accion: Accion): void {
    const negado = this.probar(accion);
    if (negado) throw new Error(`${accion.tipo}: ${negado}`);
  }

  /** Avanza en pasos cortos, como el pulso del anfitrión. */
  pasar(ms: number): void {
    const fin = this.t + ms;
    while (this.t < fin) {
      this.t = Math.min(fin, this.t + 500);
      this.estado = avanzar(this.estado, this.t);
    }
  }

  libre(): string {
    return LETRAS.find((l) => this.p.letras[l] === null)!;
  }

  /** Juega quien tiene el turno y devuelve la jugada. */
  jugar(palabra = `${this.libre()}palabra${this.palabras++}`): Jugada {
    const turno = this.p.turno!;
    this.hacer({ tipo: 'jugar', jugadorId: turno.jugadorId, turnoId: turno.id, palabra });
    return this.p.jugadas.at(-1)!;
  }

  impugnar(jugadorId: string, jugada: Jugada): void {
    this.hacer({ tipo: 'impugnar', jugadorId, jugadaId: jugada.id });
  }

  votar(vale: boolean, ...quienes: string[]): void {
    for (const jugadorId of quienes) {
      this.hacer({ tipo: 'votar', jugadorId, votoId: this.p.votacion!.id, vale });
    }
  }

  conectar(jugadorId: string, conectado: boolean): void {
    this.hacer({ tipo: 'conexion', jugadorId, conectado });
  }

  /** Quién, de qué tipo y cuánto le queda. */
  turno(): [string, string, number] | null {
    const t = this.p.turno;
    return t && [t.jugadorId, t.tipo, t.limite - this.t];
  }

  puntos(id: string): number {
    return this.estado.jugadores.find((j) => j.id === id)!.puntos;
  }

  estadoDe(jugada: Jugada): Jugada['estado'] | undefined {
    return this.p.jugadas.find((j) => j.id === jugada.id)?.estado;
  }
}
