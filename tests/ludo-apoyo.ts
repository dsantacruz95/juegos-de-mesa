import { vi } from 'vitest';
import {
  aplicar,
  avanzar,
  crearEstado,
  type Accion,
  type AccionLudo,
  type Color,
  type EstadoLudo,
  type Numero,
  type Opciones,
  type Partida,
  type Suceso,
} from '../src/juegos/ludo/motor';
import { crearAnfitrion, type Anfitrion } from '../src/juegos/ludo/red/anfitrion';
import { Cliente } from '../src/juegos/ludo/red/cliente';
import { RedMemoria } from '../src/sala/transporte/memoria';
import { semilla } from './apoyo';

export const NOMBRES = ['Ana', 'Beto', 'Caro', 'Dani'];

export const OPCIONES: Opciones = { modo: 'todos', largo: 'clasico', segundos: 15 };

/** El número del azar que hace salir `n` en el dado. */
export const sale = (n: Numero) => (n - 1) / 6 + 0.01;

type SinQuien = AccionLudo | { tipo: 'unir'; apodo: string } | { tipo: 'iniciar' } | { tipo: 'salir' | 'expulsar' } | { tipo: 'conexion'; conectado: boolean };

/**
 * Sala de motor con jugadores j0, j1… y reloj a mano. Las casas se reparten 0, 2, 1 y 3, así que por color
 * quedan j0, j2, j1, j3. Con dos, juegan los colores 0 y 2.
 */
export function sala(personas: number, opciones: Partial<Opciones> = {}) {
  let proximo = 0;
  const azar = () => proximo;
  const s = {
    e: crearEstado({ ...OPCIONES, ...opciones }) as EstadoLudo,
    ahora: 1_000,
    hacer(accion: SinQuien, jugadorId = 'j0') {
      const r = aplicar(s.e, { ...accion, jugadorId } as Accion, { ahora: s.ahora, azar });
      s.e = r.estado;
      return r.negado;
    },
    /** Como el pulso del anfitrión, revisa mientras pasa el tiempo: un hueco largo sería una suspensión. */
    pasar(ms: number, sinRed = false) {
      for (let queda = ms; queda > 0; queda -= 250) {
        s.ahora += Math.min(queda, 250);
        s.e = avanzar(s.e, { ahora: s.ahora, azar, sinRed });
      }
    },
    /** Lo que saldrá en los tiros siguientes, también en los que haga el juego. */
    dado: (n: Numero) => void (proximo = sale(n)),
    get p(): Partida {
      return s.e.partida!;
    },
    puesto: (color: Color) => s.p.puestos.find((x) => x.color === color)!,
    /** Coloca fichas a mano para montar la situación. */
    poner(color: Color, ...fichas: number[]) {
      s.puesto(color).fichas = fichas;
    },
    deQuien: () => s.puesto(s.p.turno!.color).jugadorId,
    /** Empieza con el turno en `color`, pasada la animación de inicio. */
    iniciar(color: Color = 0) {
      proximo = 0;
      const negado = s.hacer({ tipo: 'iniciar' });
      if (negado) throw new Error(negado);
      s.p.turno!.color = s.p.turno!.mueve = color;
      s.pasar(2_000);
    },
    tirar(n: Numero) {
      s.dado(n);
      s.pasar(3_000);
      return s.hacer({ tipo: 'tirar', turnoId: s.p.turno!.id }, s.deQuien());
    },
    mover: (ficha: number) => s.hacer({ tipo: 'mover', turnoId: s.p.turno!.id, ficha }, s.deQuien()),
    ultimo: <T extends Suceso['tipo']>(tipo: T) => s.e.sucesos.findLast((x): x is Extract<Suceso, { tipo: T }> => x.tipo === tipo),
  };
  for (let i = 0; i < personas; i++) s.hacer({ tipo: 'unir', apodo: NOMBRES[i]! }, `j${i}`);
  return s;
}

/** Sala en memoria con su anfitrión y sus invitados. */
export async function montar({ personas, opciones = {}, mirones = 0, semillaDe = 7, dirige = true }: {
  personas: number;
  opciones?: Partial<Opciones>;
  mirones?: number;
  semillaDe?: number;
  /** El anfitrión juega; si no, es el tablero. */
  dirige?: boolean;
}) {
  const red = new RedMemoria({ retraso: () => 100 });
  const equipo = red.transporte();
  const azar = semilla(semillaDe);
  let fijo: number | null = null;
  const anfitrion: Anfitrion = await crearAnfitrion({
    transport: equipo, opciones: { ...OPCIONES, ...opciones }, apodo: dirige ? 'Ana' : null, titulo: 'Ludo', ubicacion: 'PE',
    enLobby: true, ahora: Date.now, fecha: Date.now, azar: () => fijo ?? azar(),
  });
  const entrar = (apodo: string, mirar = false) => {
    const propio = red.transporte();
    const textos: string[] = [];
    const transport = {
      ...propio,
      unirse: async (codigo: string, corte: AbortSignal) => {
        const enlace = await propio.unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          cerrar: () => enlace.cerrar(),
          alCerrar: (f: () => void) => enlace.alCerrar(f),
          enviar: (t: string) => enlace.enviar(t),
          alRecibir: (f: (t: string) => void) => enlace.alRecibir((t) => (textos.push(t), f(t))),
        };
      },
    };
    const cliente = new Cliente({ transport, codigo: anfitrion.codigo, apodo, mirar, ahora: Date.now });
    return { cliente, textos, equipo: propio };
  };
  const gente = Array.from({ length: personas }, (_, i) => entrar(NOMBRES[i + (dirige ? 1 : 0)]!));
  const miran = Array.from({ length: mirones }, () => entrar('', true));
  const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  return {
    red, equipo, anfitrion, entrar, gente, miran, avanzar,
    dado: (n: Numero | null) => void (fijo = n === null ? null : sale(n)),
  };
}
