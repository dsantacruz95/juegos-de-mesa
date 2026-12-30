import { useEffect, useId, useRef, type ReactNode } from 'react';
import estilos from './Dialogo.module.css';

/** Ventana modal: el navegador atrapa el foco, cierra con Escape y lo devuelve al botón que la abrió. */
export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ventana = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => ventana.current!.showModal(), []);
  return (
    <dialog ref={ventana} className={estilos.dialogo} aria-labelledby={id} onClose={alCerrar}>
      <div className={estilos.encima}>
        <h2 id={id}>{titulo}</h2>
        <button type="button" onClick={() => ventana.current?.close()}>
          Cerrar
        </button>
      </div>
      {children}
    </dialog>
  );
}
