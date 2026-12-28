import { COLORES, css } from '../escena/colores';
import { LETRAS } from '../motor/cartillas';
import { CENTRO } from '../motor/constantes';
import { tiene } from '../motor/figuras';
import { Ficha } from './Mesa3D';
import estilos from './Cartilla.module.css';
import { nombreDe } from './textos';

interface Props {
  numeros: readonly number[];
  /** Las casillas de la figura. */
  casillas: number;
  marcas: number;
  titulo: string;
  className?: string;
}

const FILAS = [0, 1, 2, 3, 4];

function Letras() {
  return (
    <thead>
      <tr>
        {LETRAS.map((letra, i) => (
          <th key={letra} scope="col" style={{ background: css(COLORES[i]!) }}>
            {letra}
          </th>
        ))}
      </tr>
    </thead>
  );
}

/** La cartilla que se toca. Sus casillas son donde caen las fichas. */
export function Cartilla({
  numeros,
  casillas,
  marcas,
  titulo,
  className = '',
  pendientes,
  castigada,
  alTocar,
}: Props & {
  pendientes: number;
  /** La casilla del último error, mientras dura el castigo. */
  castigada: number | null;
  alTocar: (casilla: number) => void;
}) {
  return (
    <table className={`${estilos.carton} ${className}`}>
      <caption className="oculto">{titulo}</caption>
      <Letras />
      <tbody>
        {FILAS.map((f) => (
          <tr key={f}>
            {FILAS.map((c) => {
              const i = f * 5 + c;
              const centro = i === CENTRO;
              const marcada = centro || tiene(marcas, i);
              const pedida = tiene(casillas, i);
              const fallo = castigada !== null && numeros[i] === castigada;
              return (
                <td key={c} data-casilla data-pedida={pedida || undefined} data-fallo={fallo || undefined}>
                  <Ficha fase={marcada ? 'puesta' : tiene(pendientes, i) ? 'aire' : null} centro={centro} />
                  <button
                    type="button"
                    aria-label={
                      centro ? 'Centro libre, marcado' : `${nombreDe(numeros[i]!)}${pedida ? ', pedida' : ''}${marcada ? ', marcada' : ''}${fallo ? ', no ha salido' : ''}`
                    }
                    aria-pressed={marcada}
                    onClick={() => !centro && alTocar(i)}
                  >
                    {centro ? '★' : numeros[i]}
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Para mirar: la de quien canta BINGO, la ganadora o la propia antes de empezar. */
export function CartillaFija({ numeros, casillas, marcas, titulo, className = '' }: Props) {
  return (
    <table className={`${estilos.carton} ${estilos.fija} ${className}`}>
      <caption className="oculto">{titulo}</caption>
      <Letras />
      <tbody>
        {FILAS.map((f) => (
          <tr key={f}>
            {FILAS.map((c) => {
              const i = f * 5 + c;
              const marcada = i !== CENTRO && tiene(marcas, i);
              const pedida = tiene(casillas, i);
              return (
                <td key={c} data-pedida={pedida || undefined} data-marcada={marcada || undefined} data-centro={i === CENTRO || undefined}>
                  <b>{i === CENTRO ? '★' : numeros[i]}</b>
                  {marcada && <i aria-hidden="true">✓</i>}
                  {(pedida || marcada) && <span className="oculto">{`${pedida ? ', pedida' : ''}${marcada ? ', marcada' : ''}`}</span>}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
