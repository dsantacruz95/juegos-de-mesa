// Sacar preguntas del banco sin repetir y mezclar sus opciones.
import type { Materia } from '../preguntas/tipos';
import type { Banco, Viva } from './tipos';

export const alAzar = <T>(lista: readonly T[], azar: () => number): T => lista[Math.floor(azar() * lista.length)]!;

export function mezclada<T>(lista: readonly T[], azar: () => number): T[] {
  const nueva = [...lista];
  for (let i = nueva.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [nueva[i], nueva[j]] = [nueva[j]!, nueva[i]!];
  }
  return nueva;
}

/**
 * Devuelve la pregunta y los lugares ya usados de su materia, en orden. Dos preguntas pueden tener la misma respuesta:
 * va primero una que no se haya dicho y, si no queda, la que se dijo hace más. Agotadas todas, se olvida la mitad
 * más antigua: las recientes no vuelven.
 */
export function sortear(banco: Banco, materia: Materia, usadas: readonly number[], azar: () => number): { viva: Viva; usadas: number[] } {
  const lista = banco[materia];
  const lugares = lista.map((_, i) => i);
  const quedan = lugares.some((i) => !usadas.includes(i)) ? usadas : usadas.slice(Math.ceil(usadas.length / 2));
  const respuesta = (i: number) => lista[i]?.correcta.toLowerCase();
  const libres = lugares.filter((i) => !quedan.includes(i)).map((i) => ({ i, dicha: quedan.findLastIndex((u) => respuesta(u) === respuesta(i)) }));
  const antes = Math.min(...libres.map((l) => l.dicha));
  const lugar = alAzar(libres.filter((l) => l.dicha === antes), azar).i;
  const { texto, correcta, malas, dato } = lista[lugar]!;
  const opciones = mezclada([correcta, ...malas], azar);
  return {
    viva: { texto, opciones, correcta: opciones.indexOf(correcta), dato: dato ?? null },
    usadas: [...quedan, lugar],
  };
}
