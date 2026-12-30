// El final: quién ganó, los puestos y otra partida.
import { useEffect, useRef, type ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Figura, Marco } from '../../../ui/Marco';
import { Sentarme } from '../../../ui/Sentarme';
import { apodoDe } from '../../../ui/textos';
import { competidorDe, esEquipo, MAX_JUGADORES, MIN_JUGADORES, type Competidor } from '../motor';
import type { PartidaPublica } from '../red/mensajes';
import { Dialogo } from './Dialogo';
import { Equipos, faltaEquipo, ReglasDeSala } from './EsperaTrivia';
import estilos from './Final.module.css';
import { Personas } from './Menu';
import { Album } from './Piezas';
import type { MesaTrivia } from './Sala';
import { Tabla } from './Tabla';
import { colorDe, nombreDe, unir } from './textos';
import { useTregua } from './useTregua';

interface Props {
  mesa: MesaTrivia;
  partida: PartidaPublica;
  alertas: ReactNode;
  ganadores: readonly Competidor[];
}

export function Final({ mesa, partida, alertas, ganadores }: Props) {
  const { estado, yo, esAnfitrion } = mesa;
  const { competidores, jugadores, anfitrionId, opciones } = estado;
  const mio = competidorDe(competidores, yo);
  const gane = !!mio && ganadores.includes(mio);
  const titulo = useRef<HTMLHeadingElement>(null);
  useEffect(() => titulo.current?.focus({ preventScroll: true }), []);
  // El doble toque de lo último no empieza otra partida.
  const lista = useTregua(partida.id, 700);
  const conectados = jugadores.filter((j) => j.conectado).length;
  const falta = conectados < MIN_JUGADORES ? `Faltan jugadores: se necesitan al menos ${MIN_JUGADORES}.` : faltaEquipo(estado);
  const puede = lista && !falta;
  const nombres = ganadores.map(nombreDe);

  return (
    <Marco className={estilos.final}>
      <Figura animo={ganadores.length ? 'feliz' : 'triste'} className={estilos.figura} />
      <h1 ref={titulo} tabIndex={-1}>
        {gane ? (esEquipo(mio) ? '¡Ganó tu equipo!' : '¡Ganaste!') : nombres.length ? `¡${nombres.length > 1 || nombres[0]!.startsWith('Los ') ? 'Ganan' : 'Gana'} ${unir(nombres)}!` : 'Nadie ganó esta vez'}
      </h1>
      {alertas}
      {ganadores.slice(0, 1).map((k) => (
        <div key={k.id} className={estilos.banda}>
          <Album personajes={k.personajes} />
        </div>
      ))}
      <div className={estilos.puestos}>
        <Tabla estado={estado} partida={null} l={{ mio, color: (k) => colorDe(k, competidores.indexOf(k)) }} yo={yo} />
      </div>
      {esAnfitrion ? (
        <>
          <button type="button" className={`principal ${estilos.otra}`} aria-disabled={!puede} onClick={() => puede && mesa.iniciar()}>
            Otra partida
          </button>
          {falta && <p className="suave">{falta}</p>}
        </>
      ) : (
        <p role="status">
          Esperando a que {jugadores.some((j) => j.id === anfitrionId) ? apodoDe(jugadores, anfitrionId) : 'quien creó la sala'} empiece otra partida…
        </p>
      )}
      <Sentarme mesa={mesa} cupo={MAX_JUGADORES} Dialogo={Dialogo} />
      {opciones.equipos > 0 && <Equipos mesa={mesa} />}
      <ReglasDeSala mesa={mesa} de="-final" />
      {esAnfitrion && jugadores.some((j) => j.id !== yo) && (
        <details className="panel">
          <summary>Personas en la sala</summary>
          <Personas mesa={mesa} />
        </details>
      )}
      {esAnfitrion ? (
        <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
      ) : (
        <button type="button" onClick={mesa.salir}>
          {jugadores.some((j) => j.id === yo) ? 'Salir de la sala' : 'Dejar de mirar'}
        </button>
      )}
    </Marco>
  );
}
