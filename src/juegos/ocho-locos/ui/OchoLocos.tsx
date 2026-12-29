import { anunciar } from '../../../sala/publicacion';
import { DefinicionesNeon } from '../../../ui/emotes/neon';
import type { Avisos } from '../../../ui/mesa';
import { Salas, type JuegoEnSalas } from '../../../ui/Salas';
import { Definiciones } from '../arte/Definiciones';
import { MAX_JUGADORES } from '../motor';
import { tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposOcho } from '../red/juego';
import { Ayuda } from './Ayuda';
import { CrearOcho } from './Crear';
import { IDENTIDAD_OCHO } from './identidad';
import type { MesaOcho } from './mesa';
import { Sala } from './Sala';
import { NEGADOS } from './useNarracion';

type Jugadas = Pick<MesaOcho, 'jugar' | 'robar' | 'pasar' | 'gritar' | 'acusar' | 'mezclar' | 'sentarse' | 'conectado' | 'alReconectar'>;

const juego: JuegoEnSalas<TiposOcho, Jugadas, Anfitrion, Cliente> = {
  id: 'ocholocos',
  identidad: IDENTIDAD_OCHO,
  cupo: MAX_JUGADORES,
  admiteMirar: true,
  negados: NEGADOS,
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar: (anfitrion, directorio) => anunciar(anfitrion, directorio, 'ocholocos'),
  // Lo que se le niega a quien dirige también se avisa: si no, su mano quedaría esperando.
  jugadasPropias: (anfitrion, avisar) => ({
    jugar: (turnoId, carta, extra) => avisar(anfitrion.jugar(turnoId, carta, extra)),
    robar: (turnoId) => avisar(anfitrion.robar(turnoId)),
    pasar: (turnoId) => avisar(anfitrion.pasar(turnoId)),
    gritar: (ventanaId) => avisar(anfitrion.gritar(ventanaId)),
    acusar: (ventanaId) => avisar(anfitrion.acusar(ventanaId)),
    mezclar: () => avisar(anfitrion.mezclar()),
    // Quien crea la sala ya eligió si juega.
    sentarse: () => {},
  }),
  jugadasAjenas: (cliente) => ({
    jugar: (turnoId, carta, extra) => cliente.jugar(turnoId, carta, extra),
    robar: (turnoId) => cliente.robar(turnoId),
    pasar: (turnoId) => cliente.pasar(turnoId),
    gritar: (ventanaId) => cliente.gritar(ventanaId),
    acusar: (ventanaId) => cliente.acusar(ventanaId),
    mezclar: () => {},
    sentarse: (apodo) => cliente.sentarse(apodo),
    conectado: () => cliente.conectado(),
    alReconectar: (f) => cliente.alReconectar(f),
  }),
  pintar: (mesa: MesaOcho, avisos: Avisos) => <Sala mesa={mesa} avisos={avisos} />,
  crear: (props) => <CrearOcho {...props} />,
  ayuda: <Ayuda />,
};

export function OchoLocos() {
  return (
    <>
      <Definiciones />
      <DefinicionesNeon />
      <Salas juego={juego} />
    </>
  );
}
