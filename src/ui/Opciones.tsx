// Las opciones de una sala como tarjetas ilustradas. Debajo hay radios y casillas de verdad, que cubren toda la tarjeta.
import { useId, type ReactNode } from 'react';
import estilos from './Opciones.module.css';

export interface Opcion<V> {
  valor: V;
  texto: string;
  /** Una línea que explica qué cambia. */
  detalle?: string;
  dibujo?: ReactNode;
}

interface Props<V> {
  leyenda: string;
  /** El `name` de los radios. */
  nombre: string;
  /** Null mientras no se elija. */
  valor: V | null;
  alCambiar: (valor: V) => void;
  opciones: readonly Opcion<V>[];
  /** Muchas y cortas: en una sola fila. */
  corta?: boolean;
  /** Debajo de las tarjetas. */
  children?: ReactNode;
}

export function Opciones<V extends string | number | boolean | null>({ leyenda, nombre, valor, alCambiar, opciones, corta, children }: Props<V>) {
  const id = useId();
  return (
    <fieldset className={estilos.grupo}>
      <legend>{leyenda}</legend>
      <div className={corta ? estilos.cortas : estilos.tarjetas}>
        {opciones.map((o) => (
          <div key={String(o.valor)} className={estilos.tarjeta}>
            {o.dibujo && (
              <span className={estilos.dibujo} aria-hidden="true">
                {o.dibujo}
              </span>
            )}
            <label>
              <input
                type="radio"
                name={nombre}
                checked={valor === o.valor}
                onChange={() => alCambiar(o.valor)}
                aria-describedby={o.detalle ? `${id}${o.valor}` : undefined}
              />
              {o.texto}
            </label>
            {o.detalle && (
              <p id={`${id}${o.valor}`} className="suave">
                {o.detalle}
              </p>
            )}
          </div>
        ))}
      </div>
      {children}
    </fieldset>
  );
}

/** Una tarjeta que se prende y se apaga. */
export function Interruptor({
  texto,
  detalle,
  dibujo,
  puesto,
  alCambiar,
}: {
  texto: string;
  detalle?: string;
  dibujo?: ReactNode;
  puesto: boolean;
  alCambiar: (puesto: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={`${estilos.tarjeta} ${estilos.interruptor}`}>
      {dibujo && (
        <span className={estilos.dibujo} aria-hidden="true">
          {dibujo}
        </span>
      )}
      <label>
        <input type="checkbox" checked={puesto} onChange={(e) => alCambiar(e.target.checked)} aria-describedby={detalle ? id : undefined} />
        {texto}
      </label>
      {detalle && (
        <p id={id} className="suave">
          {detalle}
        </p>
      )}
      <span className={estilos.palanca} aria-hidden="true" />
    </div>
  );
}
