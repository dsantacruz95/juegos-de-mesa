import type { Color } from '../motor/cartas';
import estilos from './arte.module.css';

/** Triángulo, círculo, cuadrado, rombo o estrella, en su color. */
export function Simbolo({ color, nombre, className }: { color: Color; nombre?: string; className?: string }) {
  return (
    <svg
      className={[estilos.simbolo, estilos[color], className].filter(Boolean).join(' ')}
      viewBox="0 0 100 100"
      role={nombre ? 'img' : undefined}
      aria-label={nombre}
      aria-hidden={nombre ? undefined : true}
    >
      <use href={`#bx-simbolo-${color}`} fill={color === 'multi' ? 'url(#bx-iris)' : 'currentColor'} />
    </svg>
  );
}
