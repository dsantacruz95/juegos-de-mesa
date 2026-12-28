// Única función que lee lo privado para enviarlo. Campo por campo: el estado nunca se copia con `...`.
import type { DatosDeSala, Destino } from '../../../sala/nucleo/juego';
import type { EstadoBingo, Puesto } from '../motor';
import type { VistaBingo } from './mensajes';

export function vistaPara(e: EstadoBingo, sala: DatosDeSala, para: Destino): VistaBingo {
  const { puestos, salidas } = e.privado;
  const { partida: p } = e;
  const suyo = para === null ? undefined : puestos[para];
  const cantaElCantador = p?.cantos.some((c) => c.jugadorId === sala.anfitrionId);
  return {
    ...sala,
    objetivo: e.objetivo,
    jugadores: e.jugadores.map(({ id, apodo, conectado }) => ({ id, apodo, conectado, juega: id in puestos })),
    partida: p && {
      id: p.id,
      fase: p.fase,
      bolilla: salidas.at(-1) ?? null,
      van: salidas.length,
      cantos: p.cantos,
      delCantador: cantaElCantador ? puestos[sala.anfitrionId]!.cartilla.numeros : null,
      ganador: p.ganador,
    },
    mia: suyo ? deUno(suyo) : null,
    sucesos: e.sucesos,
  };
}

const deUno = ({ cartilla, marcas, castigo, rechazo }: Puesto): Puesto => ({ cartilla, marcas, castigo, rechazo });
