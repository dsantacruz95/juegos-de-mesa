// La sala de Trivia. Quien la dirige tiene el banco en su navegador; los demás reciben cada pregunta sin su respuesta.
import { abrirSala, tomarSala, AnfitrionDeSala, type OpcionesDeSala, type VistaDeSala } from '../../../sala/nucleo/anfitrion';
import type { FalloConexion } from '../../../sala/transporte/tipos';
import { azarCripto } from '../../../azar';
import type { Banco, Opciones } from '../motor';
import type { Materia } from '../preguntas/tipos';
import { trivia, type TiposTrivia } from './juego';
import type { VistaTrivia } from './mensajes';

export interface OpcionesAnfitrion extends Omit<OpcionesDeSala, 'azar'> {
  opciones: Opciones;
  /** Por defecto, criptográfico: de él sale dónde queda la correcta. */
  azar?: () => number;
  /** Las pruebas ponen el suyo. */
  banco?: Banco;
}

export type VistaAnfitrion = VistaDeSala<VistaTrivia>;

/** Nadie más lo descarga: va en un archivo aparte que solo pide quien crea o toma la sala. */
async function cargarBanco(): Promise<Banco> {
  try {
    return (await import('../preguntas')).BANCO;
  } catch {
    throw 'sin_conexion' satisfies FalloConexion;
  }
}

export class Anfitrion extends AnfitrionDeSala<TiposTrivia> {
  private jugar(accion: TiposTrivia['accion']) {
    return this.sinSenal ? ('sin_senal' as const) : this.jugarLocal(accion);
  }

  configurar(opciones: Opciones) {
    return this.jugar({ tipo: 'configurar', opciones });
  }

  mezclarEquipos() {
    return this.jugar({ tipo: 'mezclar' });
  }

  /** Ganan quienes vayan primero. */
  cerrarPartida(partida: number) {
    return this.jugar({ tipo: 'terminar', partida });
  }

  // Lo mismo que hace un invitado, si quien dirige también juega.

  girar(ronda: number) {
    return this.jugar({ tipo: 'girar', ronda });
  }

  elegir(partida: number, materia: Materia) {
    return this.jugar({ tipo: 'elegir', partida, materia });
  }

  responder(ronda: number, opcion: number) {
    return this.jugar({ tipo: 'responder', ronda, opcion });
  }

  quitar(ronda: number) {
    return this.jugar({ tipo: 'quitar', ronda });
  }

  cambiarDeEquipo(equipo: number) {
    return this.jugar({ tipo: 'equipo', equipo });
  }
}

/** Con `apodo: null` esta pantalla es el tablero. Rechaza con un `FalloSala` o un `FalloConexion`. */
export async function crearAnfitrion({ opciones, banco, ...resto }: OpcionesAnfitrion): Promise<Anfitrion> {
  return abrirSala(Anfitrion, trivia(banco ?? (await cargarBanco()), opciones), { ...resto, azar: resto.azar ?? azarCripto });
}

export type OpcionesDeRelevo = Omit<Parameters<typeof tomarSala>[3], 'azar'> & { azar?: () => number; banco?: Banco };

/** Sigue la sala de quien se fue. Las opciones y todo lo demás vienen en la copia. */
export async function tomarAnfitrion(codigo: string, { banco, ...opciones }: OpcionesDeRelevo): Promise<Anfitrion> {
  // El banco va primero: sin él no se toma una sala que no se podría seguir.
  const juego = trivia(banco ?? (await cargarBanco()));
  return tomarSala(Anfitrion, juego, codigo, { ...opciones, azar: opciones.azar ?? azarCripto });
}
