import { LETRAS, type Letra } from '../motor';
import estilos from './Disco2D.module.css';
import { repartir } from './reparto';

const SITIOS = repartir(LETRAS.length, 137, 96);

/** El disco inclinado con sus 20 fichas; la usada se hunde y se apaga. */
export function Disco2D({ letras, apurado }: { letras: Record<Letra, number | null>; apurado?: boolean }) {
  return (
    <svg
      className={`${estilos.disco} ${apurado ? estilos.apurado : ''}`}
      viewBox="0 0 320 250"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse className={estilos.base} cx="160" cy="131" rx="157" ry="114" />
      <ellipse className={estilos.plato} cx="160" cy="121" rx="157" ry="114" />
      <ellipse className={estilos.anillo} cx="160" cy="121" rx="98" ry="66" />
      <path className={estilos.rayo} d="M170 77 132 127h24l-8 40 40-54h-25z" />
      {LETRAS.map((letra, i) => (
        <g key={letra} transform={`translate(${160 + SITIOS[i]!.x} ${121 + SITIOS[i]!.y})`}>
          <ellipse className={estilos.sombra} cy="4" rx="15.5" ry="13" />
          <g className={letras[letra] === null ? estilos.libre : estilos.usada}>
            <ellipse rx="15.5" ry="13" />
            <text dy="0.36em">{letra}</text>
          </g>
        </g>
      ))}
    </svg>
  );
}
