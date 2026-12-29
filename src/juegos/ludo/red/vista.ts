// Lo que se envía de una sala de Ludo. Campo por campo: `privado` no sale.
import type { DatosDeSala } from '../../../sala/nucleo/juego';
import type { EstadoLudo } from '../motor';
import type { VistaLudo } from './mensajes';

export function vistaPara(e: EstadoLudo, sala: DatosDeSala): VistaLudo {
  return {
    ...sala,
    jugadores: e.jugadores,
    opciones: e.opciones,
    partida: e.partida,
    sucesos: e.sucesos,
    hora: e.privado.revisado ?? 0,
  };
}
