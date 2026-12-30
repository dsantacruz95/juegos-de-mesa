// Las salas de Trivia: lo que este juego pone a la entrada común.
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import { Qr } from '../../../ui/Qr';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { MAX_JUGADORES } from '../motor';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposTrivia } from '../red/juego';
import { Ayuda } from './Ayuda';
import { useCamposDeSala } from './CamposDeSala';
import { IDENTIDAD_TRIVIA } from './identidad';
import { Sala, type Jugadas } from './Sala';
import { NEGADOS } from './textos';

function CrearTrivia(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  // Todo viene elegido: crear la sala toma dos toques.
  const campos = useCamposDeSala();
  return (
    <Crear
      {...props}
      pideApodo={campos.pideApodo}
      resumen={campos.resumen}
      crear={(datos) => crearAnfitrion({ transport: transporte, opciones: campos.opciones, foto, ...datos })}
    >
      {campos.campos}
    </Crear>
  );
}

const juego: JuegoEnSalas<TiposTrivia, Jugadas, Anfitrion, Cliente> = {
  id: 'trivia',
  identidad: IDENTIDAD_TRIVIA,
  cupo: MAX_JUGADORES,
  admiteMirar: true,
  negados: NEGADOS,
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar: (anfitrion, directorio) => anunciar(anfitrion, directorio, 'trivia'),
  jugadasPropias: (anfitrion, avisar) => ({
    girar: (ronda) => avisar(anfitrion.girar(ronda)),
    elegir: (partida, materia) => avisar(anfitrion.elegir(partida, materia)),
    responder: (ronda, opcion) => avisar(anfitrion.responder(ronda, opcion)),
    quitar: (ronda) => avisar(anfitrion.quitar(ronda)),
    cambiarDeEquipo: (equipo) => avisar(anfitrion.cambiarDeEquipo(equipo)),
    sentarse: () => {},
    dirigir: {
      configurar: (opciones) => avisar(anfitrion.configurar(opciones)),
      mezclarEquipos: () => avisar(anfitrion.mezclarEquipos()),
      terminar: (partida) => avisar(anfitrion.cerrarPartida(partida)),
    },
  }),
  jugadasAjenas: (cliente) => ({
    girar: (ronda) => cliente.girar(ronda),
    elegir: (partida, materia) => cliente.elegir(partida, materia),
    responder: (ronda, opcion) => cliente.responder(ronda, opcion),
    quitar: (ronda) => cliente.quitar(ronda),
    cambiarDeEquipo: (equipo) => cliente.cambiarDeEquipo(equipo),
    sentarse: (apodo) => cliente.sentarse(apodo),
  }),
  pintar: (mesa, avisos) => <Sala mesa={mesa} avisos={avisos} qr={<Qr codigo={mesa.estado.codigo} juego="trivia" />} />,
  crear: (props) => <CrearTrivia {...props} />,
  ayuda: <Ayuda />,
};

export function SalasTrivia() {
  return <Salas juego={juego} />;
}
