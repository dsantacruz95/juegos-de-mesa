import type { ReactNode } from 'react';
import { useDespierto } from '../../../ui/ganchos';
import { Titulo } from '../../../ui/Titulo';
import { MIN_JUGADORES } from '../motor';
import { BotonSonido } from './efectos';
import { BotonEmotes } from './Emotes';
import type { MesaBichos } from './Sala';
import { MenuSala, Puestos, Sentarme } from './Tablero';
import estilos from './Tablero.module.css';
import { apodoDe } from './textos';

interface Props {
  mesa: MesaBichos;
  alertas?: ReactNode;
  qr?: ReactNode;
  ayuda?: ReactNode;
}

/** Quién ganó y cómo quedaron los cuerpos. */
export function Final({ mesa, alertas, qr, ayuda }: Props) {
  const { estado, yo, esAnfitrion } = mesa;
  const { puestos, ganadores } = estado.partida!;
  useDespierto(true);
  const ganador = ganadores[0]!;
  const faltan = estado.jugadores.filter((j) => j.conectado).length < MIN_JUGADORES;
  const anfitrion = estado.jugadores.find((j) => j.id === estado.anfitrionId);
  const sentado = estado.jugadores.some((j) => j.id === yo);

  return (
    <main className={`${estilos.tablero} ${estilos.final}`}>
      <header className={estilos.cabecera}>
        <span className={estilos.sala}>BICHOS · Sala {estado.codigo}</span>
        <div className={estilos.botones}>
          <BotonEmotes />
          <BotonSonido />
          {esAnfitrion ? (
            <MenuSala mesa={mesa} qr={qr} ayuda={ayuda} />
          ) : (
            <button type="button" onClick={mesa.salir}>
              Salir
            </button>
          )}
        </div>
      </header>

      <Titulo className={estilos.campeon}>{ganador === yo ? '¡Ganaste!' : `¡Gana ${apodoDe(estado, ganador)}!`}</Titulo>
      {alertas}

      <div className={estilos.acciones}>
        {esAnfitrion ? (
          <>
            <button type="button" className="principal" disabled={faltan} onClick={mesa.iniciar}>
              Jugar otra partida
            </button>
            {faltan && <p>Faltan jugadores: se necesitan al menos 2.</p>}
          </>
        ) : (
          <>
            <p>
              {anfitrion ? `Esperando a que ${anfitrion.apodo} empiece otra partida.` : 'Esperando a que empiece otra partida.'}
              {sentado && !puestos.some((p) => p.id === yo) && ' Juegas desde la próxima partida.'}
            </p>
            <Sentarme mesa={mesa} />
          </>
        )}
      </div>

      {/* Quien ganó, primero. */}
      <Puestos mesa={mesa} puestos={[...puestos].sort((a, b) => Number(b.id === ganador) - Number(a.id === ganador))} />
    </main>
  );
}
