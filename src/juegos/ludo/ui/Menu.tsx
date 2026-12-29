// El menú de la sala durante la partida: el código, para invitar a mirar, y cómo irse.
import { useRef } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Copiar } from '../../../ui/Copiar';
import estilos from './Ayuda.module.css';
import type { PropsDeSala } from './Sala';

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
