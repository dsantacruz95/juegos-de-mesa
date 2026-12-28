import { useState } from 'react';
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import type { Avisos } from '../../../ui/mesa';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { Definiciones } from '../arte/Definiciones';
import { SEGUNDOS_POR_DEFECTO, type OpcionesDeMazo, type Segundos } from '../motor';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposBichos } from '../red/juego';
import { Ayuda } from './Ayuda';
import { Qr } from './Qr';
import { RolYTiempo, type Rol } from './RolYTiempo';
import { Sala, type MesaBichos } from './Sala';
import { BICHOS, NEGADOS } from './textos';

const pintar = (mesa: MesaBichos, avisos: Avisos) => (
  <Sala mesa={mesa} avisos={avisos} qr={<Qr codigo={mesa.estado.codigo} />} ayuda={<Ayuda mazoCon={mesa.estado.mazoCon} />} />
);

type Jugadas = Pick<MesaBichos, 'jugar' | 'descartar' | 'frenar' | 'terminar' | 'sentarse'>;

const juego: JuegoEnSalas<TiposBichos, Jugadas, Anfitrion, Cliente> = {
  id: 'bichos',
  cupo: BICHOS.cupo,
  admiteMirar: true,
  negados: NEGADOS,
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar: (anfitrion, directorio) => anunciar(anfitrion, directorio, 'bichos'),
  jugadasPropias: (anfitrion, avisar) => ({
    jugar: (turnoId, carta, objetivo) => avisar(anfitrion.jugar(turnoId, carta, objetivo)),
    descartar: (turnoId, cartas) => avisar(anfitrion.descartar(turnoId, cartas)),
    frenar: (turnoId) => avisar(anfitrion.frenar(turnoId)),
    terminar: (turnoId) => avisar(anfitrion.terminarPaso(turnoId)),
    // Quien crea la sala ya eligió si juega.
    sentarse: () => {},
  }),
  jugadasAjenas: (cliente) => ({
    jugar: (turnoId, carta, objetivo) => cliente.jugar(turnoId, carta, objetivo),
    descartar: (turnoId, cartas) => cliente.descartar(turnoId, cartas),
    frenar: (turnoId) => cliente.frenar(turnoId),
    terminar: (turnoId) => cliente.terminarPaso(turnoId),
    sentarse: (apodo) => cliente.sentarse(apodo),
  }),
  pintar,
  crear: (props) => <CrearBichos {...props} />,
  antes: (
    <p>
      <a href="../">← Otros juegos</a>
    </p>
  ),
  ayuda: (
    <>
      <Definiciones />
      <Ayuda />
    </>
  ),
  salida: <a href="../">← Otros juegos</a>,
};

export function Bichos() {
  return <Salas juego={juego} />;
}

function CrearBichos(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  const [rol, ponerRol] = useState<Rol | null>(null);
  const [segundos, ponerSegundos] = useState<Segundos>(SEGUNDOS_POR_DEFECTO);
  const [mazoCon, ponerMazo] = useState<OpcionesDeMazo>({ expansion: false, viti: true });
  return (
    <Crear
      {...props}
      pideApodo={rol !== 'tablero'}
      validar={() => (rol ? '' : 'Elige si vas a jugar o si esta pantalla es el tablero.')}
      crear={(datos) => crearAnfitrion({ transport: transporte, segundos, mazoCon, foto, ...datos })}
    >
      <RolYTiempo
        rol={rol}
        alCambiarRol={ponerRol}
        segundos={segundos}
        alCambiarSegundos={ponerSegundos}
        mazoCon={mazoCon}
        alCambiarMazo={ponerMazo}
      />
    </Crear>
  );
}
