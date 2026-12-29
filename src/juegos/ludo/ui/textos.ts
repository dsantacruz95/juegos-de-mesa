// Lo que se dice de la partida. Sale de lo que el guion ya contó, nunca del resultado que viene.
import type { Acto } from '../guion';
import { TONOS } from '../escena/colores';
import { BASE, DADO_MS, META, type Color, type Largo, type MotivoLocal, type MotivoNegado, type Partida, type Suceso } from '../motor';

/** Para el formulario de la sala y la ayuda. */
export const DURACION: Record<Largo, string> = {
  rapido: 'unos 13 minutos entre 4',
  clasico: 'unos 40 minutos entre 4',
};

export const REGLAS: readonly string[] = [
  'Con 6 sacas una ficha de tu casa. En rápido, con 1 o con 6.',
  'Sacas 6, comes o llegas a la meta: tiras otra vez. Al tercer 6 seguido pierdes el turno.',
  'Si caes sobre una ficha rival que está sola, vuelve a su casa. En estrellas y salidas nadie come.',
  'Dos fichas de tu equipo juntas se protegen; todos pueden pasar por encima.',
  'A la meta se entra con el número justo.',
  'En parejas, el de enfrente es tu compañero. Cuando metes todas las tuyas, mueves las suyas. Ganan cuando entran las de los dos.',
  'Gana el primero que mete todas. El dado sale al azar en el equipo de quien creó la sala.',
];

export const apodoDe = (partida: Partida, sucesos: readonly Suceso[], color: Color): string =>
  partida.puestos.find((p) => p.color === color)?.apodo ??
  sucesos.flatMap((s) => (s.tipo === 'salio' && s.color === color ? [s.apodo] : []))[0] ??
  TONOS[color].nombre;

export const unir = (nombres: readonly string[]) => nombres.join(' y ');

export interface Frase {
  texto: string;
  /** Algo que quien juega no debe perderse aunque ya le toque. */
  notable: boolean;
}

/** Lo último que ya se puede contar en el instante `t`. `yo`: mi color, para hablarme de tú. */
export function ultimaFrase(partida: Partida, actos: readonly Acto[], t: number, yo: Color | null): Frase | null {
  const sucesos = actos.map((a) => a.suceso);
  const nombre = (c: Color) => apodoDe(partida, sucesos, c);
  const dice = (texto: string, notable = false): Frase => ({ texto, notable });
  for (let i = actos.length - 1; i >= 0; i--) {
    const { suceso: s, inicio, fin } = actos[i]!;
    if (inicio > t) continue;
    switch (s.tipo) {
      case 'empieza':
        return dice(s.color === yo ? 'Empiezas tú' : `Empieza ${nombre(s.color)}`);
      case 'dado': {
        const mio = s.color === yo;
        if (t < inicio + DADO_MS) return dice(mio ? 'Rueda tu dado…' : `${nombre(s.color)} tira el dado…`);
        const salio = s.solo === 'tiempo'
          ? `Se acabó el tiempo: salió ${s.n}`
          : mio ? `Sacaste ${s.n}` : `${nombre(s.color)} sacó ${s.n}`;
        if (s.nada === 'tres_seis') return dice(`Tres 6 seguidos: ${mio ? 'pierdes' : `${nombre(s.color)} pierde`} el turno`, true);
        if (s.nada === 'exacto') return dice(`${salio}: falta el número justo para la meta`, true);
        if (s.nada) return dice(`${salio}: ${mio ? 'no puedes' : 'no puede'} mover`, true);
        return dice(salio);
      }
      case 'mueve': {
        // Mientras camina, sigue a la vista lo que salió en el dado.
        if (t < fin) continue;
        const quien = s.por ?? s.color;
        const mio = quien === yo;
        const tarde = s.solo === 'tiempo' ? ' (se acabó el tiempo)' : '';
        const deQuien = s.por === undefined ? '' : s.color === yo ? ' tuya' : ` de ${nombre(s.color)}`;
        if (s.come.length) {
          if (s.come.some((c) => c.color === yo)) return dice(`¡${nombre(quien)} te comió una ficha!${tarde}`, true);
          const comidos = unir(s.come.map((c) => nombre(c.color)));
          return dice(`¡${mio ? 'Te comiste' : `${nombre(quien)} se comió`} a ${comidos}!${tarde}`, true);
        }
        if (s.a === META) return dice(`¡${mio ? 'Metiste' : `${nombre(quien)} metió`} una ficha${deQuien} a la meta!${tarde}`, true);
        if (s.de === BASE) return dice(`${mio ? 'Sacaste' : `${nombre(quien)} sacó`} una ficha${deQuien}${tarde}`);
        const avance = `${mio ? 'Avanzaste' : `${nombre(quien)} avanzó`} ${s.a - s.de}`;
        return dice(`${avance}${deQuien && ` con una ficha${deQuien}`}${tarde}`);
      }
      case 'salio':
        return dice(`${s.apodo} salió${s.sigue ? ': sus fichas siguen solas' : ''}`, true);
      case 'automatico':
        return dice(s.color === yo ? 'Quedaste en automático' : `${nombre(s.color)} queda en automático`, true);
      default:
        continue;
    }
  }
  return null;
}

export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  no_es_tu_turno: '',
  jugada_invalida: 'Esa jugada no se puede.',
  color_ocupado: 'Esa casa ya está tomada.',
  en_curso: 'La partida ya empezó.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores para empezar.',
  no_existe: 'Esa persona ya no está en la sala.',
  sin_senal: 'Sin conexión: espera un momento.',
};
