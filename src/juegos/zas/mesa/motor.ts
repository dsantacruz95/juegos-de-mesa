// Reglas puras del modo mesa: la palabra se dice en voz alta y solo se toca la letra.
// Sin React, red ni DOM: el reloj y el azar llegan de fuera. Ninguna función modifica el estado recibido.
import { CUENTA_MS, MAX_JUGADORES, MIN_JUGADORES, PUNTOS_PARA_GANAR, TURNO_MS } from '../motor/constantes';
import { LETRAS, type Letra } from '../motor/letras';

/** La categoría se muestra sola antes de la cuenta, y el "¡ZAS!" después. */
export const CATEGORIA_MS = 1_500;
export const ZAS_MS = 800;
export const INICIO_MS = CATEGORIA_MS + CUENTA_MS + ZAS_MS;
export const ELIMINADO_MS = 2_500;
/** Tras cambiar el turno no se acepta otro toque: evita el doble toque y el de quien llega tarde. */
export const BLOQUEO_MS = 250;
/** Al salir el "¡ZAS!", un dedo que iba a una letra no debe caer en "No vale". */
export const BLOQUEO_ELIMINADO_MS = 600;

export type Fase = 'cuenta' | 'turno' | 'eliminado' | 'finRonda' | 'finPartida';
export type TipoSuceso = 'ronda' | 'toque' | 'recarga' | 'eliminado' | 'punto' | 'victoria' | 'devuelta';

export interface Mesa {
  /** Los jugadores son su puesto: 0 a `puntos.length - 1`, en el sentido del turno. */
  puntos: number[];
  vivos: boolean[];
  /** A quién le toca. En `eliminado`, quién cayó; en `finRonda` y `finPartida`, quién ganó. */
  turno: number;
  usadas: Letra[];
  baraja: readonly string[];
  carta: number;
  ronda: number;
  fase: Fase;
  /** Fin de la fase con tiempo, o null. */
  limite: number | null;
  /** Con la pausa puesta, lo que le quedaba a la fase. */
  pausado: number | null;
  bloqueadoHasta: number;
  /** El estado justo antes de la última letra, para "No vale". */
  previo: Mesa | null;
  suceso: { n: number; tipo: TipoSuceso };
}

export const categoriaDe = (m: Mesa) => m.baraja[m.carta % m.baraja.length]!;

export function crearMesa(jugadores: number, categorias: readonly string[], ahora: number, azar: () => number): Mesa {
  if (jugadores < MIN_JUGADORES || jugadores > MAX_JUGADORES) throw new Error('De 2 a 8 jugadores');
  if (categorias.length === 0) throw new Error('Faltan categorías');
  const baraja = [...categorias];
  for (let i = baraja.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [baraja[i], baraja[j]] = [baraja[j]!, baraja[i]!];
  }
  return {
    puntos: Array<number>(jugadores).fill(0),
    vivos: Array<boolean>(jugadores).fill(true),
    turno: 0,
    usadas: [],
    baraja,
    carta: 0,
    ronda: 1,
    fase: 'cuenta',
    limite: ahora + INICIO_MS,
    pausado: null,
    bloqueadoHasta: 0,
    previo: null,
    suceso: { n: 1, tipo: 'ronda' },
  };
}

const sucede = (m: Mesa, tipo: TipoSuceso) => ({ n: m.suceso.n + 1, tipo });

function siguienteVivo(vivos: readonly boolean[], desde: number): number {
  let i = desde;
  do i = (i + 1) % vivos.length;
  while (!vivos[i]);
  return i;
}

const darTurno = (m: Mesa, turno: number, ahora: number): Mesa => ({
  ...m,
  turno,
  fase: 'turno',
  limite: ahora + TURNO_MS,
  bloqueadoHasta: ahora + BLOQUEO_MS,
});

/** Aplica lo que venció. Devuelve el mismo objeto si no cambió nada. */
export function avanzar(m: Mesa, ahora: number): Mesa {
  if (m.pausado !== null || m.limite === null || ahora < m.limite) return m;
  if (m.fase === 'cuenta') return darTurno(m, m.turno, ahora);
  if (m.fase === 'turno') {
    const vivos = m.vivos.map((v, i) => v && i !== m.turno);
    return {
      ...m,
      vivos,
      fase: 'eliminado',
      limite: ahora + ELIMINADO_MS,
      bloqueadoHasta: ahora + BLOQUEO_ELIMINADO_MS,
      suceso: sucede(m, 'eliminado'),
    };
  }
  // Termina el "¡ZAS!" del eliminado.
  if (m.vivos.filter(Boolean).length > 1) return darTurno(m, siguienteVivo(m.vivos, m.turno), ahora);
  const ganador = m.vivos.indexOf(true);
  const puntos = m.puntos.map((p, i) => (i === ganador ? p + 1 : p));
  const fin = puntos[ganador]! >= PUNTOS_PARA_GANAR;
  return {
    ...m,
    puntos,
    turno: ganador,
    fase: fin ? 'finPartida' : 'finRonda',
    limite: null,
    bloqueadoHasta: ahora + BLOQUEO_ELIMINADO_MS,
    suceso: sucede(m, fin ? 'victoria' : 'punto'),
  };
}

export function tocar(estado: Mesa, letra: Letra, ahora: number): Mesa {
  const m = avanzar(estado, ahora);
  if (m.fase !== 'turno' || m.pausado !== null || ahora < m.bloqueadoHasta || m.usadas.includes(letra)) return m;
  const previo = { ...m, previo: null };
  const siguiente = siguienteVivo(m.vivos, m.turno);
  if (m.usadas.length + 1 < LETRAS.length) {
    return { ...darTurno(m, siguiente, ahora), usadas: [...m.usadas, letra], previo, suceso: sucede(m, 'toque') };
  }
  // Se acabaron las letras: otra categoría y siguen los que quedan.
  return {
    ...m,
    turno: siguiente,
    usadas: [],
    carta: m.carta + 1,
    fase: 'cuenta',
    limite: ahora + INICIO_MS,
    previo,
    suceso: sucede(m, 'recarga'),
  };
}

/** El grupo no acepta la última palabra: se vuelve a justo antes, con el turno completo. */
export function noVale(estado: Mesa, ahora: number): Mesa {
  const m = avanzar(estado, ahora);
  if (!m.previo || m.pausado !== null || ahora < m.bloqueadoHasta) return m;
  return { ...darTurno(m.previo, m.previo.turno, ahora), previo: null, suceso: sucede(m, 'devuelta') };
}

export function pausar(estado: Mesa, ahora: number): Mesa {
  const m = avanzar(estado, ahora);
  if (m.pausado !== null || m.limite === null) return m;
  return { ...m, pausado: m.limite - ahora };
}

export function seguir(m: Mesa, ahora: number): Mesa {
  if (m.pausado === null) return m;
  return { ...m, pausado: null, limite: ahora + m.pausado, bloqueadoHasta: ahora + BLOQUEO_MS };
}

/** Empieza otro puesto en cada ronda. */
export function siguienteRonda(m: Mesa, ahora: number): Mesa {
  if (m.fase !== 'finRonda' || ahora < m.bloqueadoHasta) return m;
  return {
    ...m,
    vivos: m.vivos.map(() => true),
    turno: m.ronda % m.puntos.length,
    usadas: [],
    carta: m.carta + 1,
    ronda: m.ronda + 1,
    fase: 'cuenta',
    limite: ahora + INICIO_MS,
    previo: null,
    suceso: sucede(m, 'ronda'),
  };
}

export const restante = (m: Mesa, ahora: number) => m.pausado ?? Math.max(0, (m.limite ?? ahora) - ahora);
