import { useEffect, useRef, type ReactNode } from 'react';
import { Confirmar } from '../../../ui/Confirmar';
import { Organo } from '../arte/Organo';
import { sanos, SANOS_PARA_GANAR, type PuestoPublico } from '../motor';
import estilos from './Partida.module.css';
import type { MesaBichos } from './Sala';
import { apodoDe, nombreDePila } from './textos';

/** Ventana nativa que empieza bajo la cabecera, así turno y tiempo siguen a la vista. */
export function Dialogo({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  const ventana = useRef<HTMLDialogElement>(null);
  useEffect(() => ventana.current?.showModal(), []);
  return (
    <dialog ref={ventana} className={estilos.dialogo} aria-label={titulo} onClose={alCerrar}>
      <div className={estilos.encabezado}>
        <h2>{titulo}</h2>
        <button type="button" autoFocus onClick={() => ventana.current?.close()}>
          Cerrar
        </button>
      </div>
      {children}
    </dialog>
  );
}

export function DetalleRival({ mesa, puesto, alCerrar }: { mesa: MesaBichos; puesto: PuestoPublico; alCerrar: () => void }) {
  const apodo = apodoDe(mesa.estado, puesto.id);
  return (
    <Dialogo titulo={apodo} alCerrar={alCerrar}>
      <p className="suave">
        {puesto.cartas === 1 ? '1 carta' : `${puesto.cartas} cartas`} en la mano · {sanos(puesto.cuerpo)} de{' '}
        {SANOS_PARA_GANAR} sanos
      </p>
      {puesto.cuerpo.length === 0 && <p>Todavía no tiene órganos.</p>}
      <ul className={estilos.detalle}>
        {puesto.cuerpo.map((pila) => (
          <li key={pila[0]}>
            <Organo pila={pila} />
            <span>{nombreDePila(pila)}</span>
          </li>
        ))}
      </ul>
      {mesa.esAnfitrion && (
        <Confirmar
          etiqueta="Expulsar"
          nombre={`Expulsar a ${apodo}`}
          pregunta={`¿Sacar a ${apodo}?`}
          alConfirmar={() => mesa.expulsar(puesto.id)}
        />
      )}
    </Dialogo>
  );
}
