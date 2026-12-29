import { COLOR, nombreDeCarta } from '../arte/nombres';
import { cartaDe, type Suceso } from '../motor';
import type { VistaOcho } from '../red/mensajes';

/** Quien ya salió sigue teniendo nombre: lo guarda su suceso, que al final siempre está entre los recientes. */
export const apodoDe = (estado: VistaOcho, id: string): string =>
  estado.jugadores.find((j) => j.id === id)?.apodo ??
  estado.sucesos.findLast((s): s is Extract<Suceso, { tipo: 'salio' }> => s.tipo === 'salio' && s.jugadorId === id)?.apodo ??
  'Alguien';

/** Lo que pasó, en una línea. El grito no queda escrito: solo se anuncia en el momento. */
export function narrar(s: Suceso, estado: VistaOcho, yo: string | null): string {
  if (!('jugadorId' in s)) {
    if (s.tipo === 'vuelta') return 'Cambia el sentido';
    if (s.tipo === 'baraja') return 'Se barajó el descarte';
    if (s.tipo === 'gana') {
      const nombres = s.ganadores.map((id) => (id === yo ? 'tú' : apodoDe(estado, id))).join(' y ');
      if (s.ganadores.length === 1) return s.ganadores[0] === yo ? '¡Ganaste!' : `¡Gana ${nombres}!`;
      return s.ganadores.includes(yo!) ? `¡Ganan ${nombres}!` : `Ganan ${nombres}`;
    }
    return 'La partida se detuvo';
  }
  const mio = s.jugadorId === yo;
  const quien = mio ? 'Tú' : apodoDe(estado, s.jugadorId);
  switch (s.tipo) {
    case 'juega': {
      const loca = !('color' in cartaDe(s.carta));
      return `${quien}: ${nombreDeCarta(s.carta)}${loca ? `, pide ${COLOR[s.color].nombre}` : ''}`;
    }
    case 'salta':
      return `${quien} ${mio ? 'pierdes' : 'pierde'} el turno`;
    case 'roba':
      return s.cuantas ? `${quien} ${mio ? 'robaste' : 'robó'} ${s.cuantas}` : 'No quedan cartas que robar';
    case 'pasa':
      return `${quien} ${mio ? 'pasaste' : 'pasó'}`;
    case 'pillado':
      if (s.acusadoId === yo) return `¡${quien} te pilló! Robas ${s.cuantas}`;
      return `¡${quien} ${mio ? 'pillaste' : 'pilló'} a ${apodoDe(estado, s.acusadoId)}! Roba ${s.cuantas}`;
    case 'acusa_mal':
      return `${quien} ${mio ? 'acusaste' : 'acusó'} mal y ${mio ? 'robas' : 'roba'} ${s.cuantas}`;
    case 'empieza':
      return `${quien} ${mio ? 'empiezas' : 'empieza'}`;
    case 'salio':
      return `${s.apodo} salió`;
    case 'grito':
      return '';
  }
}
