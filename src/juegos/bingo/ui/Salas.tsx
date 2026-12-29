// Las salas de BINGO: lo que este juego pone a la entrada común.
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { Qr } from '../../../ui/Qr';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposBingo } from '../red/juego';
import { Ayuda } from './Ayuda';
import { IDENTIDAD_BINGO } from './identidad';
import { BINGO, jugadasAjenas, jugadasPropias, NEGADOS, pintar, useCamposDeSala, type MesaBingo } from './Bingo';

type Jugadas = Pick<MesaBingo, 'marcar' | 'cantar' | 'cambiarCartilla' | 'sentarse' | 'cantador'>;

const juego: JuegoEnSalas<TiposBingo, Jugadas, Anfitrion, Cliente> = {
  id: 'bingo',
  identidad: IDENTIDAD_BINGO,
  cupo: BINGO.cupo,
  admiteMirar: true,
  negados: NEGADOS,
  sinAsiento: 'Quien canta',
  pide: { pregunta: (nombre) => `${nombre} salió. ¿Quieres cantar tú?`, si: 'Cantar yo' },
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar: (anfitrion, directorio) => anunciar(anfitrion, directorio, 'bingo'),
  jugadasPropias,
  jugadasAjenas,
  pintar: (mesa, avisos) => pintar(mesa, avisos, <Qr codigo={mesa.estado.codigo} juego="bingo" />),
  crear: (props) => <CrearBingo {...props} />,
  ayuda: <Ayuda />,
};

export function SalasBingo() {
  return <Salas juego={juego} />;
}

function CrearBingo(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  // Lo de siempre viene elegido: crear la sala toma dos toques.
  const campos = useCamposDeSala({ juega: true, eleccion: { figura: 'full', libre: 0 } });
  return (
    <Crear
      {...props}
      pideApodo={campos.pideApodo}
      validar={campos.validar}
      resumen={campos.resumen}
      crear={(datos) => crearAnfitrion({ transport: transporte, objetivo: campos.objetivo!, foto, ...datos })}
    >
      {campos.campos}
    </Crear>
  );
}
