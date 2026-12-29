// El color de un 8 loco: cuatro botones enormes y un solo toque. Dice cuántas tengo de cada uno.
import { useEffect, useRef } from 'react';
import { Carta } from '../arte/Carta';
import { COLOR } from '../arte/nombres';
import { colorDe, COLORES, type CartaId } from '../motor';
import estilos from './ElegirColor.module.css';
import type { Jugada } from './useJugada';

export function ElegirColor({ jugada, mano }: { jugada: Jugada; mano: readonly CartaId[] }) {
  const { loca } = jugada;
  const raiz = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null;
    raiz.current?.querySelector('button')?.focus({ preventScroll: true });
    // Al cerrar, el foco vuelve a la carta desde la que se abrió, si sigue ahí.
    return () => antes?.focus({ preventScroll: true });
  }, []);
  return (
    <div
      ref={raiz}
      className={estilos.elegir}
      role="group"
      aria-label="Elige el color"
      onClick={(e) => e.target === e.currentTarget && jugada.soltar()}
      onKeyDown={(e) => e.key === 'Escape' && jugada.soltar()}
    >
      <div className={estilos.rueda}>
        {COLORES.map((color) => {
          const tengo = mano.filter((c) => colorDe(c) === color).length;
          return (
            <button key={color} type="button" className={estilos[color]} onClick={() => jugada.elegir(color)}>
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <use href={`#ol-simbolo-${color}`} width="100" height="100" />
              </svg>
              <b>{COLOR[color].nombre}</b>
              <small>tienes {tengo}</small>
            </button>
          );
        })}
        <span className={estilos.carta} aria-hidden="true">
          <Carta carta={loca!} sinNombre />
        </span>
      </div>
      <button type="button" className={estilos.volver} onClick={jugada.soltar}>
        Mejor otra carta
      </button>
    </div>
  );
}
