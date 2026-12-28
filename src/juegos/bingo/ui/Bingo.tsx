// Lo que conecta las pantallas de BINGO con la entrada a las salas. La entrada (lobby, crear, código) la
// ponen los componentes compartidos: a `Crear` se le dan `useCamposDeSala`; a `SalaPropia` y `SalaAjena`,
// las jugadas, `NEGADOS` y `pintar`.
import type { Avisos } from '../../../ui/mesa';
import type { Anfitrion } from '../red/anfitrion';
import type { Cliente } from '../red/cliente';
import type { MotivoLocal, MotivoNegado } from '../motor/tipos';
import { Sala, type MesaBingo, type PropsDeSala } from './Sala';

export { useCamposDeSala } from './CamposDeSala';
export { BINGO, NEGADOS } from './textos';
export type { MesaBingo };

type Jugadas = Pick<MesaBingo, 'marcar' | 'cantar' | 'cambiarCartilla' | 'sentarse' | 'cantador'>;

export function jugadasPropias(anfitrion: Anfitrion, avisar: (motivo: MotivoNegado | MotivoLocal | null) => void): Jugadas {
  return {
    marcar: (partida, numero) => avisar(anfitrion.marcar(partida, numero)),
    cantar: (partida) => avisar(anfitrion.cantar(partida)),
    cambiarCartilla: (cartilla) => avisar(anfitrion.cambiarCartilla(cartilla)),
    sentarse: () => {},
    cantador: {
      cabina: () => anfitrion.cabina(),
      sacar: (partida, van) => avisar(anfitrion.sacar(partida, van)),
      resolver: (canto, vale) => avisar(anfitrion.resolver(canto, vale)),
      terminarSinGanador: (partida) => avisar(anfitrion.terminarSinGanador(partida)),
      ponerObjetivo: (objetivo) => avisar(anfitrion.ponerObjetivo(objetivo)),
    },
  };
}

export function jugadasAjenas(cliente: Cliente): Jugadas {
  return {
    marcar: (partida, numero) => cliente.marcar(partida, numero),
    cantar: (partida) => cliente.cantar(partida),
    cambiarCartilla: (cartilla) => cliente.cambiarCartilla(cartilla),
    sentarse: (apodo) => cliente.sentarse(apodo),
  };
}

export const pintar = (mesa: MesaBingo, avisos: Avisos, qr?: PropsDeSala['qr']) => <Sala mesa={mesa} avisos={avisos} qr={qr} />;
