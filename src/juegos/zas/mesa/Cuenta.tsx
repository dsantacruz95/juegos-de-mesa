// La categoría entra de golpe y cae la cuenta: 3, 2, 1 y "¡ZAS!". Solo pinta: el tiempo llega de fuera.
import type { CSSProperties, ReactNode } from 'react';
import { Ajustado } from '../../../ui/Ajustado';
import estilos from './Cuenta.module.css';

const COLOR_PASO = ['#ffc93b', '#b6ff3b', '#22e6ff', '#ff3bd4'];
const CHISPAS = Array.from({ length: 24 }, (_, i) => i);

interface Props {
  categoria: string;
  /** 3, 2, 1; 0 es el "¡ZAS!" y null, la categoría sola. */
  paso: number | null;
  aviso: string;
  children: ReactNode;
}

export function Cuenta({ categoria, paso, aviso, children }: Props) {
  const fase = paso === null ? estilos.presenta : paso === 0 ? estilos.remate : estilos.contando;
  return (
    <div className={`${estilos.cuenta} ${fase}`} style={paso === null ? undefined : ({ '--paso': COLOR_PASO[paso] } as CSSProperties)}>
      {paso !== null && (
        // La llave repite los efectos con cada número.
        <div key={paso} className={estilos.efectos} aria-hidden="true">
          <span className={estilos.rayos} />
          <span className={estilos.onda} />
          <span className={`${estilos.onda} ${estilos.segunda}`} />
          {paso === 0 && (
            <>
              <svg className={estilos.rayo} viewBox="0 0 64 64">
                <path d="M36 2 12 37h17l-5 25 28-36H34z" />
              </svg>
              {CHISPAS.map((i) => (
                <span key={i} className={estilos.chispa} style={{ '--i': i } as CSSProperties} />
              ))}
            </>
          )}
        </div>
      )}
      {/* La misma categoría para cada lado de la mesa. */}
      <div className={`${estilos.lado} ${estilos.lejos}`}>
        <Ajustado className={estilos.categoria!} texto={categoria} oculto />
      </div>
      <div className={estilos.escenario}>
        {paso === null ? (
          <p className={estilos.aviso}>{aviso}</p>
        ) : (
          <p key={paso} className={paso === 0 ? estilos.zas : estilos.numero}>
            {paso === 0 ? '¡ZAS!' : paso}
          </p>
        )}
      </div>
      <div className={`${estilos.lado} ${estilos.cerca}`}>
        <Ajustado className={estilos.categoria!} texto={categoria} />
      </div>
      <div className={estilos.controles}>{children}</div>
    </div>
  );
}
