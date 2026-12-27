import { useLayoutEffect, useRef, useState } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import estilos from './Ronda.module.css';
import * as sonido from './sonido';

interface Props {
  /** 'salir' llega con "atrás": pregunta directamente. */
  modo: 'opciones' | 'salir';
  sinMantener: boolean;
  alPonerSinMantener: (si: boolean) => void;
  alAnular: () => void;
  alSalir: () => void;
  alCerrar: () => void;
}

export function Opciones({ modo, sinMantener, alPonerSinMantener, alAnular, alSalir, alCerrar }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const porDefecto = useRef<HTMLButtonElement>(null);
  const [silencio, ponerSilencio] = useState(sonido.estaEnSilencio);
  useLayoutEffect(() => {
    if (!dialogo.current!.open) dialogo.current!.showModal();
    // `showModal` enfoca lo primero: aquí, lo que no hace daño.
    porDefecto.current!.focus();
  }, []);
  // Cerrado antes de desmontarlo, el foco vuelve a donde estaba. Su `close` avisa con `alCerrar`.
  const cerrar = () => dialogo.current!.close();

  return (
    <dialog ref={dialogo} className={estilos.dialogo} onClose={() => !dialogo.current?.open && alCerrar()} aria-label={modo === 'salir' ? '¿Salir de la ronda?' : 'Opciones'}>
      {modo === 'salir' ? (
        <>
          <h2>¿Salir de la ronda?</h2>
          <p className="suave">La ronda se descarta. Los nombres se quedan.</p>
          <button type="button" className="peligro" onClick={alSalir}>
            Salir
          </button>
          <button type="button" ref={porDefecto} onClick={cerrar}>
            Seguir jugando
          </button>
        </>
      ) : (
        <>
          <h2>Opciones</h2>
          <label className={estilos.interruptor}>
            Sonido
            <input
              type="checkbox"
              checked={!silencio}
              onChange={(e) => {
                sonido.silenciar(!e.target.checked);
                ponerSilencio(!e.target.checked);
              }}
            />
          </label>
          <label className={estilos.interruptor}>
            Ver sin mantener presionado
            <input type="checkbox" checked={sinMantener} onChange={(e) => alPonerSinMantener(e.target.checked)} />
          </label>
          {sinMantener && <p className="suave">Con lector de pantalla, usa audífonos.</p>}
          <Confirmar
            etiqueta="Anular ronda"
            pregunta="¿Anular y repartir de nuevo?"
            alConfirmar={() => {
              cerrar();
              alAnular();
            }}
          />
          <Confirmar etiqueta="Salir" pregunta="¿Salir de la ronda?" alConfirmar={alSalir} />
          <button type="button" ref={porDefecto} onClick={cerrar}>
            Cerrar
          </button>
        </>
      )}
    </dialog>
  );
}
