import type { ReactNode } from 'react';
import { Escenario } from '../escena/Escenario';
import { Confirmar } from '../../../ui/Confirmar';
import { Marcador } from './Marcador';
import type { Mesa } from './mesa';
import estilos from './Partida.module.css';
import { apodoDe } from './textos';
import { Marco } from '../../../ui/Marco';
import { Titulo } from '../../../ui/Titulo';

export function Final({ mesa, alertas }: { mesa: Mesa; alertas: ReactNode }) {
  const { estado, yo, esAnfitrion } = mesa;
  const partida = estado.partida!;
  const { ganadorId } = partida;
  const faltan = estado.jugadores.filter((j) => j.conectado).length < 2;
  return (
    <Marco className={estilos.final}>
      {alertas}
      <div className={estilos.celebracion}>
        <Escenario partida={partida} sucesos={estado.sucesos} celebrar />
      </div>
      <Titulo className={estilos.campeon}>
        {ganadorId === yo ? '¡Ganaste la partida!' : `¡${apodoDe(estado.jugadores, ganadorId)} gana la partida!`}
      </Titulo>
      <Marcador mesa={mesa} />
      {esAnfitrion ? (
        <>
          <button type="button" className="principal" disabled={faltan} onClick={mesa.iniciar}>
            Jugar otra partida
          </button>
          {faltan && <p className="suave">Faltan jugadores: se necesitan al menos 2.</p>}
          <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
        </>
      ) : (
        <>
          <p role="status">Esperando a que {apodoDe(estado.jugadores, estado.anfitrionId)} inicie otra partida…</p>
          <button type="button" onClick={mesa.salir}>
            Salir de la sala
          </button>
        </>
      )}
    </Marco>
  );
}
