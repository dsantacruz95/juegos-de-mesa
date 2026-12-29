// Única función que lee lo privado para enviarlo. Campo por campo: el estado nunca se copia con `...`.
import type { DatosDeSala, Destino } from '../../../sala/nucleo/juego';
import { DESCARTE_A_LA_VISTA, destapar, ordenar, type EstadoOcho, type Oculta } from '../motor';
import type { VistaOcho } from './mensajes';

const aLaVista = (mano: readonly Oculta[]) => ordenar(mano.map(destapar));

export function vistaPara(e: EstadoOcho, sala: DatosDeSala, para: Destino): VistaOcho {
  const { manos, mazo, descarte, robada, gritaron } = e.privado;
  const mia = para === null ? undefined : manos[para];
  const p = e.partida;
  const miVentana = para === null ? undefined : p?.ventanas.find((w) => w.jugadorId === para);
  return {
    ...sala,
    opciones: {
      parejas: e.opciones.parejas,
      acumular: e.opciones.acumular,
      hastaQueSalga: e.opciones.hastaQueSalga,
      segundos: e.opciones.segundos,
    },
    jugadores: e.jugadores.map(({ id, apodo, conectado }) => ({ id, apodo, conectado })),
    partida: p && {
      fase: p.fase,
      puestos: p.puestos.map((id) => ({ id, cartas: manos[id]?.length ?? 0 })),
      turno: p.turno && { id: p.turno.id, jugadorId: p.turno.jugadorId, limite: p.turno.limite, robo: p.turno.robo },
      sentido: p.sentido,
      color: p.color,
      castigo: p.castigo,
      ventanas: p.ventanas.map(({ id, jugadorId, minimo, volvio, acusaron }) => ({
        id,
        jugadorId,
        minimo,
        volvio,
        acusaron: [...acusaron],
      })),
      ganadores: [...p.ganadores],
      mazo: mazo.length,
      descarte: { arriba: descarte.slice(-DESCARTE_A_LA_VISTA), total: descarte.length },
      manos:
        p.fase === 'finPartida' ? Object.fromEntries(p.puestos.map((id) => [id, aLaVista(manos[id] ?? [])])) : null,
    },
    marcador: { ...e.marcador },
    mano: mia ? aLaVista(mia) : null,
    robada: robada !== null && p?.turno?.jugadorId === para ? destapar(robada) : null,
    grite: miVentana !== undefined && gritaron.includes(miVentana.id),
    sucesos: e.sucesos,
  };
}
