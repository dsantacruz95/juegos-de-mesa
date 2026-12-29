import type { CSSProperties } from 'react';
import { TONOS } from '../escena/colores';
import type { Color } from '../motor';
import estilos from './Dado.module.css';

/** La bandeja del dado. En mi turno es el botón de tirar; el dado mismo lo pinta la escena. */
export function BandejaDelDado({ color, puede, dice, className = '', alTirar }: { color: Color | null; puede: boolean; dice: string; className?: string; alTirar(): void }) {
  const estilo = { '--jugador': color === null ? '#7d6bff' : TONOS[color].neon } as CSSProperties;
  return puede ? (
    <button type="button" data-dado className={`${estilos.bandeja} ${className}`} style={estilo} aria-label="Tirar el dado" onClick={alTirar}>
      <span className={estilos.hueco} data-zona="dado" />
      <span className={estilos.rotulo}>Tirar</span>
    </button>
  ) : (
    // Recibe el foco del teclado mientras no toca tirar.
    <div data-dado tabIndex={-1} role="group" aria-label={dice || 'Dado'} className={`${estilos.bandeja} ${className}`} style={estilo}>
      <span className={estilos.hueco} data-zona="dado" />
      <span className={estilos.leyenda}>{dice}</span>
    </div>
  );
}
