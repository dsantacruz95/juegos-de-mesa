// Mensajes propios de ¡Zas!; los de sala están en `src/ui/textos.ts`.
import type { MotivoLocal, MotivoNegado, Suceso, Jugador } from '../motor';
import { MAX_JUGADORES } from '../motor/constantes';
import { apodoDe } from '../../../ui/textos';

export { apodoDe };

export const ZAS = { nombre: '¡Zas!', cupo: MAX_JUGADORES };

export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  no_es_tu_turno: 'Todavía no es tu turno.',
  vacia: 'Escribe una palabra.',
  muy_larga: 'Es muy larga: máximo 40 caracteres.',
  letra_usada: 'Esa letra ya está usada. Prueba con otra.',
  letra_fuera: 'Esa letra no está en el disco.',
  ya_rechazada: 'Esa palabra ya fue rechazada. Prueba otra.',
  en_pausa: 'La partida está en pausa. Tu palabra sigue ahí.',
  ventana_cerrada: 'Ya se cerró el tiempo para eso.',
  voto_en_curso: 'Ya hay una votación abierta.',
  ya_votaste: 'Ya votaste.',
  observador: 'Juegas desde la siguiente ronda.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores para empezar.',
  en_curso: 'Ya hay una partida en curso.',
  no_existe: 'Eso ya no está disponible.',
};

export function contarSuceso(suceso: Suceso, jugadores: readonly Jugador[], palabraDe: (id: number) => string): string | null {
  const quien = (id: string | null) => apodoDe(jugadores, id);
  switch (suceso.tipo) {
    case 'letra_apagada':
    case 'letra_devuelta':
      return null;
    case 'eliminado': {
      const porque = { tiempo: 'se acabó su tiempo', rechazos: 'tres palabras rechazadas', expulsado: 'salió de la sala' };
      return `${quien(suceso.jugadorId)} queda fuera de la ronda: ${porque[suceso.motivo]}.`;
    }
    case 'impugnacion':
      return `${quien(suceso.porId)} impugna «${palabraDe(suceso.jugadaId)}». ¡A votar!`;
    case 'voto': {
      const resultado = suceso.vale ? 'vale' : 'no vale: su letra vuelve';
      const votos = suceso.votos.map((v) => `${quien(v.jugadorId)} ${v.vale ? 'sí' : 'no'}`).join(', ');
      return `«${palabraDe(suceso.jugadaId)}» ${resultado}. ${votos ? `Votos: ${votos}.` : 'Nadie votó.'}`;
    }
    case 'recarga':
      return 'Disco completo otra vez y categoría nueva.';
    case 'gana_ronda':
      return suceso.jugadorId ? `${quien(suceso.jugadorId)} gana la ronda.` : 'Ronda sin ganador.';
    case 'gana_partida':
      return `¡${quien(suceso.jugadorId)} gana la partida!`;
    case 'partida_detenida':
      return 'La partida se detuvo: faltaban jugadores.';
  }
}
