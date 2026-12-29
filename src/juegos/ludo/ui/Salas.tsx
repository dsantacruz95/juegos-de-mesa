// Las salas de Ludo: lo que este juego pone a la entrada común. Se cargan aparte, con Firebase.
import type { RefObject } from 'react';
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import { Volver } from '../../../ui/Marco';
import { Qr } from '../../../ui/Qr';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { MAX_JUGADORES } from '../motor';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import type { TiposLudo } from '../red/juego';
import { useCamposDeSala } from './CamposDeSala';
import { IDENTIDAD_LUDO } from './identidad';
import { Sala, type Jugadas } from './Sala';
import { NEGADOS, REGLAS } from './textos';

function CrearLudo(props: PropsDeCrearSala<Anfitrion>) {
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

const juego: JuegoEnSalas<TiposLudo, Jugadas, Anfitrion, Cliente> = {
  id: 'ludo',
  identidad: IDENTIDAD_LUDO,
  cupo: MAX_JUGADORES,
  admiteMirar: true,
  negados: NEGADOS,
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar: (anfitrion, directorio) => anunciar(anfitrion, directorio, 'ludo'),
  jugadasPropias: (anfitrion, avisar) => ({
    tirar: (turnoId) => avisar(anfitrion.tirar(turnoId)),
    mover: (turnoId, ficha) => avisar(anfitrion.mover(turnoId, ficha)),
    volvi: () => avisar(anfitrion.volvi()),
    tomarColor: (color) => avisar(anfitrion.tomarColor(color)),
    dirigir: {
      acomodar: (quien, color) => avisar(anfitrion.acomodar(quien, color)),
      cambiarOpciones: (opciones) => avisar(anfitrion.cambiarOpciones(opciones)),
    },
  }),
  jugadasAjenas: (cliente) => ({
    tirar: (turnoId) => cliente.tirar(turnoId),
    mover: (turnoId, ficha) => cliente.mover(turnoId, ficha),
    volvi: () => cliente.volvi(),
    tomarColor: (color) => cliente.tomarColor(color),
  }),
  pintar: (mesa, avisos) => <Sala mesa={mesa} avisos={avisos} qr={<Qr codigo={mesa.estado.codigo} juego="ludo" />} />,
  crear: (props) => <CrearLudo {...props} />,
  antes: <Volver href="#modos" texto="Cambiar modo" />,
  ayuda: (
    <details className="panel">
      <summary>Cómo se juega</summary>
      <ul>
        {REGLAS.map((regla) => (
          <li key={regla}>{regla}</li>
        ))}
      </ul>
    </details>
  ),
  salida: <a href="#mesa">Jugar en un solo celular, sin cuenta</a>,
};

export function SalasLudo(props: { ocupada: RefObject<(() => boolean) | null>; alSalirDeSalas: () => void }) {
  return <Salas juego={juego} {...props} />;
}
