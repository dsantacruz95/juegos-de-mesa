// Única función que lee lo privado para enviarlo. Campo por campo: el estado nunca se copia con `...`.
import type { DatosDeSala, Destino } from '../../../sala/nucleo/juego';
import { destapar, type EstadoBichos } from '../motor';
import type { VistaBichos } from './mensajes';

export function vistaPara(e: EstadoBichos, sala: DatosDeSala, para: Destino): VistaBichos {
  const { manos, mazo, descarte } = e.privado;
  const mia = para === null ? undefined : manos[para];
  const arriba = descarte.at(-1);
  return {
    ...sala,
    segundos: e.segundos,
    jugadores: e.jugadores.map(({ id, apodo, conectado }) => ({ id, apodo, conectado })),
    partida: e.partida && {
      fase: e.partida.fase,
      puestos: e.partida.puestos.map(({ id, cuerpo }) => ({ id, cuerpo, cartas: manos[id]?.length ?? 0 })),
      turno: e.partida.turno,
      mazo: mazo.length,
      descarte: { arriba: arriba === undefined ? null : destapar(arriba), total: descarte.length },
      ganadores: e.partida.ganadores,
    },
    mano: mia ? mia.map(destapar) : null,
    sucesos: e.sucesos,
  };
}
