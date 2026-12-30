// Cómo se dicen los números, las fechas y las horas del panel.
import type { Tramo } from './calculo';

const fecha = (opciones: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('es-PE', { ...opciones, timeZone: 'America/Lima' });
const LARGA = fecha({ day: 'numeric', month: 'long' });
const CORTA = fecha({ day: 'numeric', month: 'short' });
const CON_DIA = fecha({ weekday: 'long', day: 'numeric', month: 'long' });
const DIA_CORTO = fecha({ weekday: 'short', day: 'numeric' });

export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

/** Con coma de miles; por debajo de 10, con un decimal si lo tiene. */
export const numero = (n: number): string => n.toLocaleString('es-PE', { maximumFractionDigits: n < 10 ? 1 : 0 });
export const cuantas = (n: number, una: string, varias: string): string => `${numero(n)} ${n === 1 ? una : varias}`;

export const entreFechas = (desde: number, hasta: number): string => LARGA.formatRange(desde, hasta);
export const fechaCorta = (t: number): string => CORTA.format(t);
export const diaCorto = (t: number): string => DIA_CORTO.format(t);

export const deTramo = ({ desde, hasta, total }: Tramo): string =>
  `${hasta - desde < 86_400_000 ? CON_DIA.format(desde) : entreFechas(desde, hasta)}: ${cuantas(total, 'partida', 'partidas')}`;

/** «de 8 a 10 p. m.», para un bloque de dos horas. */
export const deBloque = (bloque: number): string => {
  const mitad = bloque < 6 ? 'a. m.' : 'p. m.';
  const desde = (bloque * 2) % 12 || 12;
  // «10 a 12 a. m.» se leería como medianoche.
  if (desde === 10) return `de 10 ${mitad} a ${bloque < 6 ? 'mediodía' : 'medianoche'}`;
  return `de ${desde} a ${(desde % 12) + 2} ${mitad}`;
};
