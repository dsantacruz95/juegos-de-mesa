// Datos inventados con la forma de las fichas de verdad. Con la misma semilla salen siempre iguales.
import type { SalaEnVivo } from '../../src/metricas/forma';
import type { Partida } from '../../src/panel/lector';
import { semilla } from '../apoyo';

export const VIVAS: SalaEnVivo[] = [
  { j: 'bingo', n: 12, c: 13, e: 'jugando' },
  { j: 'ludo', n: 4, c: 4, e: 'jugando' },
  { j: 'ludo', n: 3, c: 4, e: 'jugando' },
  { j: 'ocholocos', n: 5, c: 5, e: 'jugando' },
  { j: 'bichos', n: 4, c: 5, e: 'jugando' },
  { j: 'zas', n: 3, c: 3, e: 'esperando' },
];

const DIA = 86_400_000;
const LABORABLE = [1, 0, 0, 0, 0, 1, 2, 3, 6, 15, 22, 9];
const FINDE = [3, 1, 0, 0, 1, 5, 7, 14, 17, 21, 27, 14];
const JUEGOS = {
  bingo: { peso: 30, dura: [5, 12], acaba: 0.94, gente: [4, 14], o: {} },
  ludo: { peso: 23, dura: [9, 17], acaba: 0.79, gente: [2, 4], o: { r: 0.66, p: 0.24 } },
  bichos: { peso: 20, dura: [11, 25], acaba: 0.85, gente: [2, 6], o: { x: 0.38, v: 0.71 } },
  ocholocos: { peso: 17, dura: [6, 15], acaba: 0.91, gente: [3, 7], o: { p: 0.29 } },
  zas: { peso: 10, dura: [7, 15], acaba: 0.89, gente: [2, 6], o: {} },
} as const;

export function inventar(dias: number, ahora: number): Partida[] {
  const azar = semilla(20261230);
  const entre = ([a, b]: readonly [number, number]) => a + azar() * (b - a);
  const elegir = (pesos: readonly number[]) => {
    let x = azar() * pesos.reduce((a, b) => a + b);
    return pesos.findIndex((p) => (x -= p) < 0);
  };
  const ids = Object.keys(JUEGOS) as (keyof typeof JUEGOS)[];
  const hoy = Math.floor((ahora - 5 * 3_600_000) / DIA);
  return Array.from({ length: dias }, (_, k) => hoy - k).flatMap((dia) => {
    const semana = new Date(dia * DIA).getUTCDay();
    const finde = semana === 0 || semana >= 5;
    return Array.from({ length: Math.round(entre(finde ? [42, 66] : [16, 28])) }, () => {
      const j = ids[elegir(ids.map((id) => JUEGOS[id].peso))]!;
      const { dura, acaba, gente, o } = JUEGOS[j];
      const i = Math.round(dia * DIA + 5 * 3_600_000 + (elegir(finde ? FINDE : LABORABLE) + azar()) * 7_200_000);
      const opciones = Object.entries(o).flatMap(([letra, parte]) => (azar() < parte ? [letra] : []));
      const f = azar() < acaba ? { f: Math.round(i + entre(dura) * 60_000) } : {};
      return { j, i, ...f, n: Math.round(entre(gente)), ...(opciones.length && { o: opciones.join('') }) };
    }).filter((p) => p.i < ahora - 1_800_000);
  });
}
