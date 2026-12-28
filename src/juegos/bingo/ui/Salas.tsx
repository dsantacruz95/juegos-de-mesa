// Las salas de BINGO: lo que este juego pone a la entrada común.
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { Qr } from '../../bichos/ui/Qr';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposBingo } from '../red/juego';
import { Ayuda } from './Ayuda';
import { BINGO, jugadasAjenas, jugadasPropias, NEGADOS, pintar, useCamposDeSala, type MesaBingo } from './Bingo';

type Jugadas = Pick<MesaBingo, 'marcar' | 'cantar' | 'cambiarCartilla' | 'sentarse' | 'cantador'>;

const juego: JuegoEnSalas<TiposBingo, Jugadas, Anfitrion, Cliente> = {
  id: 'bingo',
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
  antes: (
    <p>
      <a href="../">← Otros juegos</a>
    </p>
  ),
  ayuda: <Ayuda />,
  salida: <a href="../">← Otros juegos</a>,
};

export function SalasBingo() {
  return <Salas juego={juego} />;
}

function CrearBingo(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  const campos = useCamposDeSala();
  return (
    <Crear
      {...props}
      pideApodo={campos.pideApodo}
      validar={campos.validar}
      crear={(datos) => crearAnfitrion({ transport: transporte, objetivo: campos.objetivo!, foto, ...datos })}
    >
      {campos.campos}
    </Crear>
  );
}
