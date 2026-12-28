// La figura que hay que llenar: el hueco de las losetas 3D y, debajo, su versión 2D.
import type { CSSProperties } from 'react';
import { CENTRO } from '../motor/constantes';
import { tiene } from '../motor/figuras';
import estilos from './Objetivo.module.css';

interface Props {
  casillas: number;
  nombre: string;
  /** En la espera se llena en bucle. */
  repite?: boolean;
  /** Al cambiar (otra bolilla), vuelve a llenarse. */
  vuelta?: string;
  className?: string;
}

export function Objetivo({ casillas, nombre, repite, vuelta, className = '' }: Props) {
  let paso = 0;
  return (
    <div className={`${estilos.zona} ${className}`} data-zona="objetivo" role="img" aria-label={`Figura a completar: ${nombre}`}>
      <span key={`${casillas}:${vuelta ?? ''}`} className={estilos.rejilla} data-repite={repite || undefined}>
        {Array.from({ length: 25 }, (_, i) => {
          const pedida = tiene(casillas, i);
          return (
            <i
              key={i}
              data-pedida={pedida || undefined}
              data-centro={i === CENTRO || undefined}
              style={pedida ? ({ '--paso': paso++ } as CSSProperties) : undefined}
            />
          );
        })}
      </span>
    </div>
  );
}
