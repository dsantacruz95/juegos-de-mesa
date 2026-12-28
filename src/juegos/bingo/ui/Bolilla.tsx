// La bolilla del momento: el hueco de la 3D y su versión 2D. Solo existe la actual: nada de las anteriores.
import { useRef, type CSSProperties } from 'react';
import { COLORES, css } from '../escena/colores';
import type { EstadoEscena } from '../escena/tipos';
import { columnaDe, letraDe } from '../motor/cartillas';
import estilos from './Bolilla.module.css';

export function Bolilla({ bolilla, className = '' }: { bolilla: EstadoEscena['bolilla']; className?: string }) {
  // La que ya estaba al entrar o reconectar no cae.
  const alEntrar = useRef(bolilla?.clave);
  if (bolilla?.clave !== alEntrar.current) alEntrar.current = undefined;
  const color = bolilla ? css(COLORES[columnaDe(bolilla.numero)]!) : undefined;
  return (
    <div
      className={`${estilos.zona} ${className}`}
      data-zona="bolilla"
      role="img"
      aria-label={bolilla ? `Bolilla ${letraDe(bolilla.numero)} ${bolilla.numero}` : 'Todavía no sale ninguna bolilla'}
    >
      <span className={estilos.puesto} style={{ '--tono': color } as CSSProperties}>
        <span className={estilos.aro} />
        {bolilla && (
          <span key={bolilla.clave} className={estilos.bola} data-cae={alEntrar.current === undefined || undefined}>
            <span className={estilos.cara}>
              <i>{letraDe(bolilla.numero)}</i>
              <b>{bolilla.numero}</b>
            </span>
          </span>
        )}
      </span>
    </div>
  );
}
