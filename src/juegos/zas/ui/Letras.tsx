import { LETRAS, type Letra } from '../motor';
import estilos from './Partida.module.css';

export function Letras({ letras }: { letras: Record<Letra, number | null> }) {
  return (
    <ul className={estilos.letras} aria-label="Letras del disco">
      {LETRAS.map((letra) => {
        const usada = letras[letra] !== null;
        return (
          <li key={letra} className={usada ? estilos.usada : undefined}>
            {letra}
            <span className="oculto">{usada ? ' usada' : ' libre'}</span>
          </li>
        );
      })}
    </ul>
  );
}
