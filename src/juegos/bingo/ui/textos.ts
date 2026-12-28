// Textos de las pantallas de BINGO.
import { apodoDe } from '../../../ui/textos';
import { letraDe } from '../motor/cartillas';
import type { IdFigura } from '../motor/figuras';
import type { MotivoLocal, MotivoNegado, Suceso } from '../motor/tipos';
import type { VistaBingo } from '../red/mensajes';

export const BINGO = { nombre: 'BINGO', cupo: 20 };

export const FIGURA: Record<IdFigura, string> = {
  full: 'FULL',
  l: 'L',
  o: 'O',
  r: 'R',
  t: 'T',
  x: 'X',
  cruz: 'Cruz',
  h: 'H',
  u: 'U',
  c: 'C',
  z: 'Z',
  marco: 'Marco',
  esquinas: '4 esquinas',
  libre: 'Otra forma',
};

/** Vacío: no hace falta decir nada (un segundo toque, o algo que ya se ve). */
export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  a_destiempo: '',
  muy_pronto: '',
  castigado: '',
  no_juegas: 'No tienes cartilla en esta partida.',
  incompleto: 'Todavía no completas la figura.',
  rechazado: 'Espera la próxima bolilla para volver a cantar.',
  en_curso: 'La partida ya empezó.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores: se necesitan al menos 2.',
  no_existe: 'Esa persona ya no está en la sala.',
  sin_red: 'Sin conexión: espera un momento para sacar.',
  hay_bingo: 'Primero resuelve el BINGO.',
  sin_bolillas: 'Ya salieron las 75.',
  quedan_bolillas: 'Todavía quedan bolillas.',
  figura_invalida: 'Sombrea al menos 4 casillas.',
};

export const nombreDe = (numero: number) => `${letraDe(numero)} ${numero}`;

export function contarSuceso(suceso: Suceso, estado: VistaBingo, yo: string | null): string {
  const quien = 'jugadorId' in suceso ? apodoDe(estado.jugadores, suceso.jugadorId) : '';
  const soy = 'jugadorId' in suceso && suceso.jugadorId === yo;
  switch (suceso.tipo) {
    case 'empieza':
      return 'Empieza la partida';
    case 'canta':
      return soy ? 'Cantaste BINGO' : `${quien} cantó BINGO`;
    case 'rechazado':
      return soy ? 'Rechazaron tu BINGO' : `Rechazaron el BINGO de ${quien}`;
    case 'gana':
      return soy ? '¡Ganaste!' : `Gana ${estado.partida?.ganador?.apodo ?? quien}`;
    case 'sin_ganador':
      return 'Nadie ganó esta vez';
    case 'objetivo':
      return `Nueva figura: ${FIGURA[estado.objetivo.figura]}`;
    case 'salio':
      return `${suceso.apodo} salió de la sala`;
    case 'partida_detenida':
      return 'La partida se detuvo: faltan jugadores';
  }
}
