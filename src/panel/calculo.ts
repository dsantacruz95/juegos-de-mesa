// De las fichas a los números del panel. Los días y las horas son los de Perú.
import type { SalaEnVivo } from '../metricas/forma';
import type { Partida } from './lector';

export const PERIODOS = [7, 30, 90] as const;
export type Periodo = (typeof PERIODOS)[number];

const DIA_MS = 86_400_000;
/** Perú no cambia de hora: siempre UTC−5. */
const PERU_MS = 5 * 3_600_000;
/** Pasado este tiempo sin llegar a su final, una partida ya no va a terminar. */
export const EN_CURSO_MS = 3 * 3_600_000;
/** El plan gratuito de Firebase. */
export const MAX_CONEXIONES = 100;

const diaDe = (t: number) => Math.floor((t - PERU_MS) / DIA_MS);
const inicioDelDia = (dia: number) => dia * DIA_MS + PERU_MS;

/** Cuándo empieza un periodo que incluye hoy. */
export const inicioDe = (dias: number, ahora: number): number => inicioDelDia(diaDe(ahora) - dias + 1);

export interface Tramo {
  desde: number;
  /** El último instante. */
  hasta: number;
  total: number;
}

export interface Resumen {
  total: number;
  /** Por día, desde la primera partida del periodo. */
  porDia: number;
  /** La mediana, en minutos; null si ninguna terminó. */
  minutos: number | null;
  /** De las que ya no están en curso, qué parte llegó a su final, de 0 a 100; null si no hay. */
  terminan: number | null;
}

const porCiento = (parte: number, todo: number) => (todo ? Math.round((parte / todo) * 100) : null);

export function resumir(partidas: readonly Partida[], ahora: number): Resumen {
  const duraciones = partidas.flatMap(({ i, f }) => (f ? [f - i] : [])).sort((a, b) => a - b);
  const mitad = duraciones[Math.floor(duraciones.length / 2)];
  const cerradas = partidas.filter(({ i, f }) => f || ahora - i > EN_CURSO_MS).length;
  const dias = partidas.length && diaDe(ahora) - diaDe(Math.min(...partidas.map((p) => p.i))) + 1;
  return {
    total: partidas.length,
    porDia: dias && partidas.length / dias,
    minutos: mitad === undefined ? null : Math.max(1, Math.round(mitad / 60_000)),
    terminan: porCiento(duraciones.length, cerradas),
  };
}

/** Un tramo por día o, con muchos días, por semana; el último siempre acaba hoy. */
export function porTramos(partidas: readonly Partida[], dias: Periodo, ahora: number): Tramo[] {
  const cada = dias > 30 ? 7 : 1;
  const hoy = diaDe(ahora);
  const tramos: Tramo[] = [];
  for (let fin = hoy; fin > hoy - dias; fin -= cada) {
    const desde = Math.max(fin - cada, hoy - dias) + 1;
    tramos.unshift({ desde: inicioDelDia(desde), hasta: inicioDelDia(fin + 1) - 1, total: 0 });
  }
  for (const { i } of partidas) {
    const tramo = tramos.find((t) => i >= t.desde && i <= t.hasta);
    if (tramo) tramo.total++;
  }
  return tramos;
}

/** Partidas por día de la semana (0 es lunes) y bloque de dos horas. */
export function porHoras(partidas: readonly Partida[]): number[][] {
  const calor = Array.from({ length: 7 }, () => Array<number>(12).fill(0));
  for (const { i } of partidas) {
    const fecha = new Date(i - PERU_MS);
    calor[(fecha.getUTCDay() + 6) % 7]![fecha.getUTCHours() >> 1]!++;
  }
  return calor;
}

/** El bloque con más partidas; null si no hay ninguna. */
export function picoDe(calor: readonly number[][]): { dia: number; bloque: number; total: number } | null {
  let pico = { dia: 0, bloque: 0, total: 0 };
  calor.forEach((fila, dia) => fila.forEach((total, bloque) => total > pico.total && (pico = { dia, bloque, total })));
  return pico.total ? pico : null;
}

/** Cada juego con lo suyo, del más jugado al menos. */
export function porJuego<P extends { j: string }>(datos: readonly P[]): { id: string; suyas: P[] }[] {
  const juegos = new Map<string, P[]>();
  for (const dato of datos) juegos.set(dato.j, [...(juegos.get(dato.j) ?? []), dato]);
  return [...juegos].map(([id, suyas]) => ({ id, suyas })).sort((a, b) => b.suyas.length - a.suyas.length);
}

const GUSTOS = [
  ['bichos', 'x', 'BICHOS con Expansión'],
  ['bichos', 'v', 'BICHOS con Viti'],
  ['ludo', 'r', 'Ludo en modo rápido'],
  ['ludo', 'p', 'Ludo en parejas'],
  ['ocholocos', 'p', 'Ocho locos en parejas'],
] as const;

/** Qué parte de las partidas de un juego usó cada opción. */
export const gustosDe = (partidas: readonly Partida[]) =>
  GUSTOS.flatMap(([juego, letra, titulo]) => {
    const suyas = partidas.filter((p) => p.j === juego);
    const parte = porCiento(suyas.filter((p) => p.o?.includes(letra)).length, suyas.length);
    return parte === null ? [] : [{ juego, titulo, parte }];
  });

/** Las líneas de un gráfico: de tres a cinco, en números redondos, de 0 hasta cubrir el máximo. */
export function escala(maximo: number): number[] {
  const tope = Math.max(maximo, 2);
  let paso = 1;
  for (let k = 0; paso * 4 < tope; k++) paso = [1, 2, 5][k % 3]! * 10 ** Math.floor(k / 3);
  return Array.from({ length: Math.ceil(tope / paso) + 1 }, (_, k) => k * paso);
}

const sumar = (salas: readonly SalaEnVivo[], de: 'n' | 'c') => salas.reduce((suma, s) => suma + s[de], 0);

export function resumirAhora(salas: readonly SalaEnVivo[]) {
  const jugando = salas.filter((s) => s.e === 'jugando');
  const esperando = salas.filter((s) => s.e === 'esperando');
  return {
    jugando: { personas: sumar(jugando, 'n'), salas: jugando.length },
    esperando: { personas: sumar(esperando, 'n'), salas: esperando.length },
    juegos: porJuego(salas).map(({ id, suyas }) => ({ id, salas: suyas.length, personas: sumar(suyas, 'n') })),
    // Con la de este panel.
    conexiones: sumar(salas, 'c') + 1,
  };
}
