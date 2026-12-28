import * as v from 'valibot';
import { vi } from 'vitest';
import {
  aplicar,
  avanzar,
  crearEstado,
  objetivoDe,
  tiene,
  casillasDe,
  type Accion,
  type AccionBingo,
  type EstadoBingo,
  type Objetivo,
} from '../src/juegos/bingo/motor';
import { crearAnfitrion, type Anfitrion } from '../src/juegos/bingo/red/anfitrion';
import { Cliente } from '../src/juegos/bingo/red/cliente';
import { MensajeAnfitrion } from '../src/juegos/bingo/red/mensajes';
import type { vistaPara } from '../src/juegos/bingo/red/vista';
import type { DatosDeSala } from '../src/sala/nucleo/juego';
import { RedMemoria } from '../src/sala/transporte/memoria';
import type { Transport } from '../src/sala/transporte/tipos';
import { semilla } from './apoyo';

// --- Motor suelto ---

type SinQuien = AccionBingo | { tipo: 'iniciar' } | { tipo: 'salir' | 'expulsar' } | { tipo: 'conexion'; conectado: boolean };

/** Sala de motor con jugadores j0, j1… y reloj a mano. */
export function sala(personas: number, objetivo: Objetivo = objetivoDe('l'), semillaDe = 1) {
  const azar = semilla(semillaDe);
  const s = {
    e: crearEstado(objetivo) as EstadoBingo,
    ahora: 1_000,
    sinRed: false,
    azar,
    hacer(accion: SinQuien, jugadorId = 'j0') {
      const r = aplicar(s.e, { ...accion, jugadorId } as Accion, { ahora: s.ahora, azar, sinRed: s.sinRed });
      s.e = r.estado;
      return r.negado;
    },
    unir: (id: string) => {
      const r = aplicar(s.e, { tipo: 'unir', jugadorId: id, apodo: id.toUpperCase() }, { ahora: s.ahora, azar });
      s.e = r.estado;
      return r.negado;
    },
    /** Como el pulso del anfitrión, revisa mientras pasa el tiempo: un hueco largo sería una suspensión. */
    pasar(ms: number) {
      for (let queda = ms; queda > 0; queda -= 1_000) {
        s.ahora += Math.min(queda, 1_000);
        s.e = avanzar(s.e, { ahora: s.ahora, azar, sinRed: s.sinRed });
      }
    },
    partida: () => s.e.partida!.id,
    puesto: (id: string) => s.e.privado.puestos[id]!,
    iniciar: () => s.hacer({ tipo: 'iniciar' }),
    sacar() {
      s.pasar(2_000);
      return s.hacer({ tipo: 'sacar', partida: s.partida(), van: s.e.privado.salidas.length });
    },
    sacarTodas() {
      while (s.e.privado.salidas.length < 75) s.sacar();
    },
    /** Los números de la cartilla de `id` en las casillas pedidas. */
    pedidos: (id: string) => casillasDe(s.e.objetivo.casillas).map((i) => s.puesto(id).cartilla.numeros[i]!),
    /** Saca hasta que salgan y los marca. */
    completar(id: string) {
      while (s.pedidos(id).some((n) => !s.e.privado.salidas.includes(n))) s.sacar();
      s.pasar(30_000);
      for (const numero of s.pedidos(id)) s.hacer({ tipo: 'marcar', partida: s.partida(), numero }, id);
    },
    cantar: (id: string) => s.hacer({ tipo: 'cantar', partida: s.partida() }, id),
    /** Un número de su cartilla que aún no salió. */
    sinSalir: (id: string) => s.puesto(id).cartilla.numeros.find((n, i) => n && !s.e.privado.salidas.includes(n) && !tiene(s.puesto(id).marcas, i))!,
    /** Uno de su cartilla que no está marcado y ya salió. */
    salido: (id: string) => s.puesto(id).cartilla.numeros.find((n, i) => n && s.e.privado.salidas.includes(n) && !tiene(s.puesto(id).marcas, i))!,
  };
  for (let i = 0; i < personas; i++) s.unir(`j${i}`);
  return s;
}

// --- Secreto ---

const PERMITIDAS = ['mia.cartilla.numeros', 'partida.delCantador', 'partida.ganador.numeros'];

/** Todas las listas de números de un mensaje, con su ruta. */
function listas(dato: unknown, ruta = ''): string[] {
  if (Array.isArray(dato)) return dato.some((x) => typeof x === 'number') ? [ruta] : dato.flatMap((x) => listas(x, ruta));
  if (typeof dato !== 'object' || dato === null) return [];
  return Object.entries(dato).flatMap(([k, x]) => listas(x, k === 'estado' ? ruta : ruta ? `${ruta}.${k}` : k));
}

/** Lo que sobra en lo enviado a un enlace: campos fuera del protocolo y listas de números donde no van. */
export function fugas(textos: readonly string[]): string[] {
  return textos.flatMap((texto) => {
    const dato: unknown = JSON.parse(texto);
    const leido = v.safeParse(MensajeAnfitrion, dato);
    return [...(leido.success ? [] : [`fuera del protocolo: ${texto}`]), ...listas(dato).filter((ruta) => !PERMITIDAS.includes(ruta))];
  });
}

export const DATOS: DatosDeSala = {
  codigo: 'ABCDEF', titulo: 'x', ubicacion: 'PE', conClave: false, enLobby: true, entradaAbierta: true,
  anfitrionId: 'j0', fotos: {}, quietoEn: null,
};

/** El mismo estado con otras bolillas anteriores: igual cuántas y la última. */
export function otraHistoria(e: EstadoBingo, azar: () => number): EstadoBingo {
  const { salidas } = e.privado;
  const ultima = salidas.at(-1);
  if (ultima === undefined) return e;
  const bolsa = Array.from({ length: 75 }, (_, i) => i + 1).filter((n) => n !== ultima);
  const otras = salidas.slice(1).map(() => bolsa.splice(Math.floor(azar() * bolsa.length), 1)[0]!);
  return { ...e, privado: { ...e.privado, salidas: [...otras, ultima] } };
}

/** Destinatarios cuya vista depende de las bolillas anteriores. */
export function dependenDelHistorial(vista: typeof vistaPara, e: EstadoBingo, azar: () => number): (string | null)[] {
  const otro = otraHistoria(e, azar);
  return [null, ...e.jugadores.map((j) => j.id)].filter((id) => JSON.stringify(vista(e, DATOS, id)) !== JSON.stringify(vista(otro, DATOS, id)));
}

// --- Sala en memoria ---

/** Anota todo lo que el anfitrión envía a un enlace, también en las reconexiones. */
function espiar(transporte: Transport): { transporte: Transport; textos: string[] } {
  const textos: string[] = [];
  return {
    textos,
    transporte: {
      ...transporte,
      unirse: async (codigo, corte) => {
        const enlace = await transporte.unirse(codigo, corte);
        return {
          identidad: enlace.identidad,
          cerrar: () => enlace.cerrar(),
          alCerrar: (f) => enlace.alCerrar(f),
          enviar: (t) => enlace.enviar(t),
          alRecibir: (f) => enlace.alRecibir((t) => (textos.push(t), f(t))),
        };
      },
    },
  };
}

export async function montar({ personas, objetivo = objetivoDe('l'), juegaElCantador = false, mirones = 0, semillaDe = 7 }: {
  personas: number;
  objetivo?: Objetivo;
  juegaElCantador?: boolean;
  mirones?: number;
  semillaDe?: number;
}) {
  const red = new RedMemoria({ retraso: () => 250 });
  const equipo = red.transporte();
  const anfitrion: Anfitrion = await crearAnfitrion({
    transport: equipo, objetivo, apodo: juegaElCantador ? 'Cantador' : null, titulo: 'Bingo', ubicacion: 'PE', enLobby: true,
    ahora: Date.now, fecha: Date.now, azar: semilla(semillaDe),
  });
  const entrar = (apodo: string, mirar = false) => {
    const propio = red.transporte();
    const { transporte, textos } = espiar(propio);
    const cliente = new Cliente({ transport: transporte, codigo: anfitrion.codigo, apodo, mirar, ahora: Date.now });
    return { cliente, textos, equipo: propio };
  };
  const gente = Array.from({ length: personas }, (_, i) => entrar(`Jugador${i}`));
  const miran = Array.from({ length: mirones }, () => entrar('', true));
  const avanzar = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  return { red, equipo, anfitrion, entrar, gente, miran, avanzar };
}
