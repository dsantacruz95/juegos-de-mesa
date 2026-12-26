// Lo que queda de cada plazo, respetando lo que la votación o la pausa congelan.
import { PAUSA_MS, VOTO_MS, type Partida } from '../motor';

/** Instante en que el turno, las ventanas y la fase están detenidos; `ahora` si corren. */
export const instante = (p: Partida, ahora: number) =>
  p.votacion ? p.votacion.limite - VOTO_MS : (p.pausaDesde ?? ahora);

export const segundos = (ms: number) => Math.max(0, Math.ceil(ms / 1000));

/** Los segundos que muestra el marcador principal en cada momento. */
export function restante(p: Partida, ahora: number): number | null {
  if (p.pausaDesde !== null) return segundos(p.pausaDesde + PAUSA_MS - ahora);
  if (p.votacion) return segundos(Math.min(VOTO_MS, p.votacion.limite - ahora));
  const desde = instante(p, ahora);
  // El tope evita mostrar de más por el margen de error del reloj estimado.
  if (p.turno) return segundos(Math.min(p.turno.limite - desde, Math.max(p.turno.presupuestoMs, 3_000)));
  if (p.limiteFase !== null) return segundos(p.limiteFase - desde);
  const ventanas = p.jugadas.filter((j) => j.estado === 'abierta').map((j) => j.ventanaHasta);
  return ventanas.length ? segundos(Math.max(...ventanas) - desde) : null;
}
