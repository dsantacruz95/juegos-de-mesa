import { BASE, META, ULTIMA_DEL_RECORRIDO } from './constantes';
import { compartida, esSegura } from './casillas';
import type { Color, Comida, Jugada, Largo, Numero, Partida } from './tipos';

export const saleCon = (n: Numero, largo: Largo) => n === 6 || (largo === 'rapido' && n === 1);
export const equipoDe = (color: Color, modo: Partida['modo']) => (modo === 'parejas' ? color % 2 : color);

/** Los rivales que se irían a su base: por cada equipo, solo si tiene una única ficha en la casilla. */
function comidas(p: Partida, color: Color, avance: number): Comida[] {
  const casilla = compartida(color, avance);
  if (casilla === null || esSegura(casilla)) return [];
  const porEquipo = new Map<number, Comida[]>();
  for (const puesto of p.puestos) {
    const equipo = equipoDe(puesto.color, p.modo);
    if (equipo === equipoDe(color, p.modo)) continue;
    puesto.fichas.forEach((de, ficha) => {
      if (compartida(puesto.color, de) !== casilla) return;
      porEquipo.set(equipo, [...(porEquipo.get(equipo) ?? []), { color: puesto.color, ficha, de }]);
    });
  }
  return [...porEquipo.values()].filter((fichas) => fichas.length === 1).flat();
}

/** Todas las jugadas de `color` con ese número, una por ficha que puede moverse. */
export function jugadasDe(p: Partida, color: Color, n: Numero): Jugada[] {
  const puesto = p.puestos.find((x) => x.color === color);
  return (puesto?.fichas ?? []).flatMap((de, ficha) => {
    const a = de === BASE ? (saleCon(n, p.largo) ? 0 : null) : de + n <= META && de < META ? de + n : null;
    return a === null ? [] : [{ ficha, de, a, come: comidas(p, color, a) }];
  });
}

/** Fichas en el mismo sitio dan la misma jugada: basta una. */
export const distintas = (jugadas: readonly Jugada[]): Jugada[] =>
  jugadas.filter((j, i) => jugadas.findIndex((x) => x.de === j.de) === i);

const merito = ({ de, a, come }: Jugada): number => {
  if (come.length) return 5_000 + a;
  if (a === META) return 4_000;
  if (de === BASE) return 3_000;
  if (de <= ULTIMA_DEL_RECORRIDO && a > ULTIMA_DEL_RECORRIDO) return 2_000 + a;
  return 1_000 + de;
};

/** Lo que juega el automático: comer, meter, sacar, entrar al pasillo o avanzar la que va más adelante. */
export const mejorJugada = (jugadas: readonly Jugada[]): Jugada => jugadas.reduce((a, b) => (merito(b) > merito(a) ? b : a));
