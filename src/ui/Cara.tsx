// Una cara con cuatro ánimos para los personajes de las pantallas comunes. Va dentro de un <svg> de 100 × 100.
import estilos from './Cara.module.css';
import type { Animo } from './identidad';

const TINTA = '#0b0718';

interface Props {
  animo: Animo;
  /** El centro entre los dos ojos. */
  x?: number;
  y?: number;
  /** Radio de cada ojo; lo demás guarda proporción. */
  r?: number;
  /** Altura de la boca, si no va pegada a los ojos. */
  boca?: number;
}

export function Cara({ animo, x = 50, y = 46, r = 9, boca = y + r * 1.9 }: Props) {
  const ojos = [x - r * 1.35, x + r * 1.35];
  const linea = { fill: 'none', stroke: TINTA, strokeWidth: r * 0.36, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  return (
    <g data-animo={animo}>
      {animo === 'feliz' ? (
        ojos.map((ox) => <path key={ox} d={`M${ox - r * 0.85} ${y + r * 0.35}q${r * 0.85} ${-r * 1.5} ${r * 1.7} 0`} {...linea} strokeWidth={r * 0.46} />)
      ) : (
        <g className={estilos.ojos}>
          {ojos.map((ox) => (
            <g key={ox}>
              <circle cx={ox} cy={y} r={r} fill="#fff" stroke={TINTA} strokeWidth={r * 0.2} />
              <g className={estilos.mirada}>
                <circle cx={ox} cy={y + (animo === 'triste' ? r * 0.3 : 0)} r={r * 0.52} fill={TINTA} />
                <circle cx={ox + r * 0.2} cy={y - r * 0.2} r={r * 0.18} fill="#fff" />
              </g>
            </g>
          ))}
        </g>
      )}
      {animo === 'triste' && (
        <>
          <path d={`M${ojos[0]! - r} ${y - r * 0.95}l${r * 1.7} ${-r * 0.7}M${ojos[1]! + r} ${y - r * 0.95}l${-r * 1.7} ${-r * 0.7}`} {...linea} />
          <path
            className={estilos.lagrima}
            d={`M${ojos[1]! + r * 0.55} ${y + r * 1.05}q${r * 0.7} ${r * 0.95} 0 ${r * 1.25}q${-r * 0.7} ${-r * 0.3} 0 ${-r * 1.25}Z`}
            fill="#8fe9ff"
            stroke={TINTA}
            strokeWidth={r * 0.14}
          />
        </>
      )}
      {animo === 'normal' && <path d={`M${x - r * 0.9} ${boca - r * 0.3}q${r * 0.9} ${r * 0.95} ${r * 1.8} 0`} {...linea} />}
      {animo === 'feliz' && (
        <>
          <path d={`M${x - r * 1.25} ${boca - r * 0.55}h${r * 2.5}q0 ${r * 1.65} ${-r * 1.25} ${r * 1.65}t${-r * 1.25} ${-r * 1.65}Z`} fill={TINTA} />
          <path d={`M${x - r * 0.6} ${boca + r * 0.62}q${r * 0.6} ${-r * 0.7} ${r * 1.2} 0q${-r * 0.6} ${r * 0.62} ${-r * 1.2} 0Z`} fill="#ff7d9c" />
        </>
      )}
      {animo === 'triste' && <path d={`M${x - r * 0.8} ${boca + r * 0.35}q${r * 0.8} ${-r * 0.9} ${r * 1.6} 0`} {...linea} />}
      {animo === 'busca' && <circle cx={x} cy={boca} r={r * 0.36} fill={TINTA} />}
    </g>
  );
}
