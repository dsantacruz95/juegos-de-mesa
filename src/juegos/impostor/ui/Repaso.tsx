// "Ver mi carta otra vez": elegir el nombre, confirmar y volver a mantener presionado.
import type { ReactNode } from 'react';
import estilos from './Ronda.module.css';

interface Props {
  nombres: string[];
  alElegir: (puesto: number) => void;
  alVolver: () => void;
  /** El titular común de la ronda. */
  titulo: ReactNode;
}

export function Repaso({ nombres, alElegir, alVolver, titulo }: Props) {
  return (
    <>
      {titulo}
      <ul className={estilos.elegir}>
        {nombres.map((nombre, i) => (
          <li key={nombre}>
            <button type="button" onClick={() => alElegir(i)}>
              {nombre}
            </button>
          </li>
        ))}
      </ul>
      <div className={estilos.pie}>
        <button type="button" onClick={alVolver}>
          Volver
        </button>
      </div>
    </>
  );
}
