// Palabras y cantidades en tubo de neón: el nombre del juego, los gritos y el castigo.
import type { CSSProperties } from 'react';
import { GLIFO, LETRA, Tubo } from './pincel';

interface Props {
  texto: string;
  /** El gas de cada letra; se repiten en orden. */
  gas?: readonly string[];
  className?: string;
  /** Letras que bailan, cada una un poco girada. */
  suelto?: boolean;
  /** Si el texto ya está escrito al lado, no se anuncia. */
  sinNombre?: boolean;
  style?: CSSProperties;
}

const ANCHO_DE_NUMERO = 58;

export function Rotulo({ texto, gas = ['#ff3bd4'], className, suelto, sinNombre, style }: Props) {
  let x = 0;
  const letras = Array.from(texto).map((letra, i) => {
    const [ancho, d] = LETRA[letra] ?? [ANCHO_DE_NUMERO, GLIFO[letra] ?? ''];
    const suya = { letra, d, x, giro: suelto ? [-7, 5, -3, 7, -5][i % 5]! : 0, baja: suelto ? [3, -4, 2, -2, 4][i % 5]! : 0 };
    x += ancho;
    return suya;
  });
  return (
    <svg
      viewBox={`-6 -26 ${x + 12} 112`}
      className={className}
      style={style}
      role={sinNombre ? undefined : 'img'}
      aria-label={sinNombre ? undefined : texto}
      aria-hidden={sinNombre}
    >
      {letras.map(({ d, x, giro, baja }, i) => (
        <g key={i} transform={`translate(${x} ${baja}) rotate(${giro} 30 40)`}>
          <Tubo d={d} gas={gas[i % gas.length]!} />
        </g>
      ))}
    </svg>
  );
}
