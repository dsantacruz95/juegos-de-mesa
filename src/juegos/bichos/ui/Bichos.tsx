import { useEffect, useState } from 'react';
import { leerAsiento } from '../../../sala/asiento';
import { normalizarCodigo } from '../../../sala/codigo';
import { anunciar } from '../../../sala/publicacion';
import type { Ubicacion } from '../../../sala/ubicacion';
import { Crear } from '../../../ui/Crear';
import { Entrar } from '../../../ui/Entrar';
import { Lobby } from '../../../ui/Lobby';
import type { Avisos } from '../../../ui/mesa';
import { SalaAjena } from '../../../ui/SalaAjena';
import { SalaPropia } from '../../../ui/SalaPropia';
import { apodoDelSalto, saltoA } from '../../../ui/salto';
import { directorio, transporte } from '../../../ui/servicios';
import { guardarUbicacion, leerUbicacion } from '../../../ui/ubicacionElegida';
import { Definiciones } from '../arte/Definiciones';
import { SEGUNDOS_POR_DEFECTO, type CartaId, type Objetivo, type Segundos } from '../motor';
import { crearAnfitrion, type Anfitrion } from '../red/anfitrion';
import { Cliente } from '../red/cliente';
import { Ayuda } from './Ayuda';
import { Qr } from './Qr';
import { RolYTiempo, type Rol } from './RolYTiempo';
import { Sala, type MesaBichos } from './Sala';
import { BICHOS, NEGADOS } from './textos';

export type Pantalla =
  | { tipo: 'lobby' }
  | { tipo: 'crear' }
  | { tipo: 'entrar'; codigo: string | null }
  | { tipo: 'propia'; anfitrion: Anfitrion }
  /** El apodo se guarda por si la sala resulta ser del otro juego; vacío al mirar. */
  | { tipo: 'ajena'; cliente: Cliente; codigo: string; apodo: string };

const codigoDelEnlace = () => normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '');

const ponerEnlace = (codigo: string | null) =>
  history.replaceState(null, '', location.pathname + location.search + (codigo ? `#sala=${codigo}` : '#salas'));

/** Sin apodo se entra a mirar. */
function unirse(codigo: string, apodo: string, secreto?: string): Pantalla {
  ponerEnlace(codigo);
  const cliente = new Cliente({ transport: transporte, codigo, apodo, secreto, mirar: !apodo });
  return { tipo: 'ajena', codigo, apodo, cliente };
}

/** Se llama una sola vez, fuera de React: puede abrir una conexión. */
export function pantallaInicial(): Pantalla {
  const codigo = codigoDelEnlace();
  if (!codigo) return { tipo: 'lobby' };
  // Tras una recarga se vuelve solo al mismo asiento, o a mirar.
  const asiento = leerAsiento(codigo).deEstaPestana;
  if (asiento) return unirse(codigo, asiento.apodo, asiento.secreto);
  const apodo = apodoDelSalto();
  return apodo ? unirse(codigo, apodo) : { tipo: 'entrar', codigo };
}

const pintar = (mesa: MesaBichos, avisos: Avisos) => (
  <Sala mesa={mesa} avisos={avisos} qr={<Qr codigo={mesa.estado.codigo} />} ayuda={<Ayuda />} />
);

export function Bichos({ inicial }: { inicial: Pantalla }) {
  const [pantalla, poner] = useState(inicial);
  const [ubicacion, ponerUbicacion] = useState(leerUbicacion);

  // Un enlace de sala pegado en esta misma pestaña.
  useEffect(() => {
    const alCambiar = () => {
      const codigo = codigoDelEnlace();
      // Dentro de una sala no se sale por tocar la dirección.
      const libre =
        pantalla.tipo === 'ajena' ? pantalla.cliente.vista().situacion === 'terminado' : pantalla.tipo !== 'propia';
      if (codigo && libre) poner({ tipo: 'entrar', codigo });
      else if (location.hash === '#salas' && libre) poner({ tipo: 'lobby' });
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, [pantalla]);

  const cambiarUbicacion = (nueva: Ubicacion) => {
    guardarUbicacion(nueva);
    ponerUbicacion(nueva);
  };
  const irA = (nueva: Pantalla) => {
    if (nueva.tipo === 'lobby' || nueva.tipo === 'crear' || nueva.tipo === 'entrar') ponerEnlace(nueva.tipo === 'entrar' ? nueva.codigo : null);
    poner(nueva);
  };
  const alLobby = () => irA({ tipo: 'lobby' });
  const alCrear = () => irA({ tipo: 'crear' });

  switch (pantalla.tipo) {
    case 'lobby':
      return (
        <Lobby
          juego="bichos"
          antes={
            <p>
              <a href="../">← Otros juegos</a>
            </p>
          }
          ayuda={
            <>
              <Definiciones />
              <Ayuda />
            </>
          }
          ubicacion={ubicacion}
          alCambiarUbicacion={cambiarUbicacion}
          alCrear={alCrear}
          alEntrar={(codigo) => irA({ tipo: 'entrar', codigo })}
        />
      );
    case 'crear':
      return (
        <CrearBichos
          ubicacion={ubicacion}
          alCambiarUbicacion={cambiarUbicacion}
          alCrear={(anfitrion) => irA({ tipo: 'propia', anfitrion })}
          alVolver={alLobby}
        />
      );
    case 'entrar':
      return (
        <Entrar
          key={pantalla.codigo}
          codigo={pantalla.codigo}
          alEntrar={(codigo, apodo, secreto) => irA(unirse(codigo, apodo, secreto))}
          alMirar={(codigo, secreto) => irA(unirse(codigo, '', secreto))}
          alVolver={alLobby}
        />
      );
    case 'propia': {
      const { anfitrion } = pantalla;
      return (
        <SalaPropia
          anfitrion={anfitrion}
          anunciar={() => anunciar(anfitrion, directorio, 'bichos')}
          jugadas={(avisar) => ({
            jugar: (turnoId: number, carta: CartaId, objetivo?: Objetivo) =>
              avisar(anfitrion.jugar(turnoId, carta, objetivo)),
            descartar: (turnoId: number, cartas: CartaId[]) => avisar(anfitrion.descartar(turnoId, cartas)),
            // Quien crea la sala ya eligió si juega.
            sentarse: () => {},
          })}
          negados={NEGADOS}
          pintar={pintar}
          alSalir={alLobby}
        />
      );
    }
    case 'ajena': {
      const { cliente } = pantalla;
      return (
        <SalaAjena
          key={cliente.secreto}
          cliente={cliente}
          codigo={pantalla.codigo}
          cupo={BICHOS.cupo}
          admiteMirar
          jugadas={() => ({
            jugar: (turnoId: number, carta: CartaId, objetivo?: Objetivo) => cliente.jugar(turnoId, carta, objetivo),
            descartar: (turnoId: number, cartas: CartaId[]) => cliente.descartar(turnoId, cartas),
            sentarse: (apodo: string) => cliente.sentarse(apodo),
          })}
          pintar={pintar}
          alOtroJuego={saltoA('bichos', pantalla.codigo, pantalla.apodo)}
          alSalir={alLobby}
          alReintentar={(codigo) => irA({ tipo: 'entrar', codigo })}
          alCrear={alCrear}
        />
      );
    }
  }
}

interface PropsDeCrear {
  ubicacion: Ubicacion;
  alCambiarUbicacion: (ubicacion: Ubicacion) => void;
  alCrear: (anfitrion: Anfitrion) => void;
  alVolver: () => void;
}

function CrearBichos(props: PropsDeCrear) {
  const [rol, ponerRol] = useState<Rol | null>(null);
  const [segundos, ponerSegundos] = useState<Segundos>(SEGUNDOS_POR_DEFECTO);
  return (
    <Crear
      {...props}
      pideApodo={rol !== 'tablero'}
      validar={() => (rol ? '' : 'Elige si vas a jugar o si esta pantalla es el tablero.')}
      crear={(datos) => crearAnfitrion({ transport: transporte, segundos, ...datos })}
    >
      <RolYTiempo rol={rol} alCambiarRol={ponerRol} segundos={segundos} alCambiarSegundos={ponerSegundos} />
    </Crear>
  );
}
