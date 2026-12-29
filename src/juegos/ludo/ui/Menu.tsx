// El menú de la sala durante la partida: el código, para invitar a mirar, y cómo irse.
import { useRef, type CSSProperties } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Copiar } from '../../../ui/Copiar';
import { TONOS } from '../escena/colores';
import estilos from './Ayuda.module.css';
import type { PropsDeSala } from './Sala';
import { Simbolo } from './Simbolo';

/** Quien creó la sala puede expulsar a cualquiera, en plena partida o al terminar. */
export function Personas({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  return (
    <ul className={estilos.personas} aria-label="Personas en la sala">
      {mesa.estado.jugadores
        .filter((j) => j.id !== mesa.yo)
        .map((j) => (
          <li key={j.id} style={{ '--jugador': TONOS[j.color].neon } as CSSProperties}>
            <Simbolo color={j.color} />
            <span>{j.apodo}</span>
            <Confirmar etiqueta="Expulsar" nombre={`Expulsar a ${j.apodo}`} pregunta={`¿Sacar a ${j.apodo}?`} alConfirmar={() => mesa.expulsar(j.id)} />
          </li>
        ))}
    </ul>
  );
}

export function Menu({ mesa }: { mesa: PropsDeSala['mesa'] }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const { codigo } = mesa.estado;
  return (
    <>
      <button type="button" className={estilos.icono} aria-label="Menú de la sala" aria-haspopup="dialog" onClick={() => dialogo.current!.showModal()}>
        <b aria-hidden="true">≡</b>
      </button>
      <dialog ref={dialogo} className={estilos.ayuda} aria-labelledby="menu-sala">
        <h2 id="menu-sala">Sala {codigo}</h2>
        <p>Con el código, quien llegue puede mirar y juega en la siguiente.</p>
        {mesa.esAnfitrion && <Personas mesa={mesa} />}
        <div className={estilos.pie}>
          <Copiar texto={`${location.origin}${location.pathname}#sala=${codigo}`} etiqueta="Copiar enlace" />
          {mesa.esAnfitrion ? (
            <Confirmar etiqueta="Cerrar sala" pregunta="¿Cerrar la sala para todos?" alConfirmar={mesa.salir} />
          ) : (
            <Confirmar etiqueta="Salir de la sala" pregunta="¿Salir de la partida?" alConfirmar={mesa.salir} />
          )}
          <button type="button" className="principal" autoFocus onClick={() => dialogo.current!.close()}>
            Volver al juego
          </button>
        </div>
      </dialog>
    </>
  );
}
