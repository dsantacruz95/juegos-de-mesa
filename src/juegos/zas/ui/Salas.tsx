// Las salas de ¡Zas!. Se cargan aparte: el modo mesa no descarga Firebase.
import type { RefObject } from 'react';
import { crearAnfitrion, tomarAnfitrion, type Anfitrion, type TiposZas } from '../../../sala/anfitrion';
import { Cliente } from '../../../sala/cliente';
import { anunciar } from '../../../sala/publicacion';
import { Crear } from '../../../ui/Crear';
import { useCuenta } from '../../../ui/cuenta';
import type { Avisos } from '../../../ui/mesa';
import { Volver } from '../../../ui/Marco';
import { Qr } from '../../../ui/Qr';
import { Salas, type JuegoEnSalas, type PropsDeCrearSala } from '../../../ui/Salas';
import { transporte } from '../../../ui/servicios';
import { CATEGORIAS } from '../categorias';
import { Ayuda } from './Ayuda';
import { IDENTIDAD_ZAS } from './identidad';
import type { Mesa } from './mesa';
import { Sala } from './Sala';
import { NEGADOS, ZAS } from './textos';

function CrearZas(props: PropsDeCrearSala<Anfitrion>) {
  const foto = useCuenta()?.foto ?? undefined;
  return (
    <Crear
      {...props}
      crear={(datos) =>
        crearAnfitrion({ transport: transporte, categorias: CATEGORIAS, foto, ...datos, apodo: datos.apodo! })
      }
    />
  );
}

type Jugadas = Pick<Mesa, 'jugar' | 'impugnar' | 'votar' | 'detener'>;

// En ¡Zas! todos juegan: `yo` nunca es null.
const pintar = (mesa: Omit<Mesa, 'yo'> & { yo: string | null }, avisos: Avisos) => (
  <Sala mesa={{ ...mesa, yo: mesa.yo! }} avisos={avisos} qr={<Qr codigo={mesa.estado.codigo} juego="zas" />} />
);

const juego: JuegoEnSalas<TiposZas, Jugadas, Anfitrion, Cliente> = {
  id: 'zas',
  identidad: IDENTIDAD_ZAS,
  cupo: ZAS.cupo,
  negados: NEGADOS,
  cliente: (opciones) => new Cliente(opciones),
  tomar: tomarAnfitrion,
  anunciar,
  jugadasPropias: (anfitrion, avisar) => ({
    jugar: (turnoId, palabra) => avisar(anfitrion.jugar(turnoId, palabra)),
    impugnar: (jugadaId) => avisar(anfitrion.impugnar(jugadaId)),
    votar: (votoId, vale) => avisar(anfitrion.votar(votoId, vale)),
    detener: () => avisar(anfitrion.detener()),
  }),
  jugadasAjenas: (cliente) => ({
    jugar: (turnoId, palabra) => cliente.jugar(turnoId, palabra),
    impugnar: (jugadaId) => cliente.impugnar(jugadaId),
    votar: (votoId, vale) => cliente.votar(votoId, vale),
  }),
  pintar,
  crear: (props) => <CrearZas {...props} />,
  antes: <Volver href="#modos" texto="Cambiar modo" />,
  ayuda: <Ayuda />,
  salida: <a href="#mesa">Jugar en un solo celular, sin cuenta</a>,
};

export function SalasZas(props: { ocupada: RefObject<(() => boolean) | null>; alSalirDeSalas: () => void }) {
  return <Salas juego={juego} {...props} />;
}
