import type { CSSProperties } from 'react';
import { cartaDe, type Carta, type CartaId, type Color } from '../motor/cartas';
import estilos from './arte.module.css';
import { CARAS, dibujoDe, esFuerte } from './Carta';
import { FORMAS } from './otros';
import { NEON, TINTA, type ColorArte } from './pincel';

export type EstadoOrgano = 'libre' | 'infectado' | 'vacunado' | 'inmunizado';

export function estadoDe(pila: readonly CartaId[]): EstadoOrgano {
  if (pila.length === 1) return 'libre';
  if (cartaDe(pila[1]!).tipo === 'bicho') return 'infectado';
  // Una sola megamedicina ya inmuniza.
  return pila.length === 2 && !esFuerte(cartaDe(pila[1]!)) ? 'vacunado' : 'inmunizado';
}

type DeColor = Extract<Carta, { color: Color }>;

interface Props {
  /** El órgano y lo que tiene encima, en orden. */
  pila: readonly CartaId[];
  /** Versión de 24 px para la lista de rivales. */
  mini?: boolean;
  nombre?: string;
  className?: string;
}

/** Órgano puesto en un cuerpo. Mide 60 × 70 px (`--ancho` lo cambia); `mini`, 24 px. */
export function Organo({ pila, mini, nombre, className }: Props) {
  const organo = cartaDe(pila[0]!) as DeColor;
  const encima = pila.slice(1).map((id) => cartaDe(id) as DeColor);
  const estado = estadoDe(pila);
  const Vista = mini ? Mini : Grande;
  // Cada órgano parpadea y late a destiempo de los demás.
  const fase = { '--fase': `${-((pila[0]! * 0.73) % 5).toFixed(2)}s` } as CSSProperties;
  return (
    <span
      style={fase}
      data-organo={mini ? undefined : ''}
      className={[mini ? estilos.mini : estilos.organo, estilos[organo.color], estilos[estado], className].filter(Boolean).join(' ')}
      role={nombre ? 'img' : undefined}
      aria-label={nombre}
      aria-hidden={nombre ? undefined : true}
    >
      <Vista color={organo.color} estado={estado} encima={encima} />
    </span>
  );
}

interface Vista {
  color: ColorArte;
  estado: EstadoOrgano;
  encima: DeColor[];
}

const relleno = (color: ColorArte) => (color === 'multi' ? 'url(#bx-iris)' : NEON[color]);

function Marca({ color, x, y, lado, tinta }: { color: ColorArte; x: number; y: number; lado: number; tinta?: boolean }) {
  return (
    <svg x={x} y={y} width={lado} height={lado} viewBox="-8 -8 116 116">
      <path d={FORMAS[color]} fill={tinta ? TINTA : relleno(color)} stroke={TINTA} strokeWidth={tinta ? 0 : 14} paintOrder="stroke" strokeLinejoin="round" />
    </svg>
  );
}

function Candado({ x, y, escala }: { x: number; y: number; escala: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${escala})`}>
      <path d="M-5-2v-4a5 5 0 0 1 10 0v4" fill="none" stroke="#fff" strokeWidth={3} />
      <rect x={-9} y={-3} width={18} height={14} rx={3} fill="#fff" />
      <path d="M0 1.500v5" stroke={TINTA} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

function Grande({ color, estado, encima }: Vista) {
  const arriba = encima.at(-1);
  const cara = estado === 'infectado' ? 'mal' : estado === 'inmunizado' ? 'feliz' : 'bien';
  return (
    // En capas HTML, para que el navegador mueva cada una sin volver a dibujarla.
    <span className={estilos.capas}>
      <span className={estilos.anillos}>
        <svg className={estilos.arte} viewBox="0 0 60 70" aria-hidden="true">
          {/* Anillos de la vacuna: uno si está vacunado, dos si ya es inmune. */}
          {(estado === 'vacunado' || estado === 'inmunizado') && (
            <g fill="none" stroke={NEON[arriba!.color]}>
              <circle cx={30} cy={32} r={26} strokeWidth={6} opacity={0.22} />
              <circle cx={30} cy={32} r={26} strokeWidth={2} />
              {estado === 'inmunizado' && <circle cx={30} cy={32} r={22} strokeWidth={1.5} strokeDasharray="5 3" />}
              <circle className={estilos.orbita} cx={30} cy={32} r={26} stroke="#fff" strokeWidth={2.4} strokeDasharray="12 69.7" />
            </g>
          )}
        </svg>
      </span>
      <span className={`${estilos.capa} ${estilos.vida}`} data-capa="vida">
        <svg className={estilos.arte} viewBox="0 0 60 70" aria-hidden="true">
          <svg x={6} y={8} width={48} height={48} viewBox="0 0 100 100" overflow="visible">
            <use href={`#bx-organo-${color}`} width="100" height="100" />
            <use href={`#bx-cara-${cara}`} {...CARAS[color]} height={CARAS[color].width} />
          </svg>
        </svg>
      </span>
      <svg className={`${estilos.arte} ${estilos.capa}`} viewBox="0 0 60 70" aria-hidden="true">
        <Marca color={color} x={2} y={2} lado={16} />
        {estado === 'vacunado' && (
          <>
            <circle cx={43} cy={53} r={15} fill={TINTA} stroke={NEON[arriba!.color]} strokeWidth={1.5} />
            <use href={`#${dibujoDe(arriba!)}`} x={27} y={37} width={32} height={32} />
          </>
        )}
        {estado === 'inmunizado' && (
          <>
            {/* Las dos medicinas juntas en una esquina, para que se vea el órgano sonriendo. */}
            <rect x={33} y={50} width={25} height={18} rx={9} fill={TINTA} stroke={NEON[arriba!.color]} strokeWidth={1.5} />
            {encima.map((m, i) => (
              <use key={i} href={`#${dibujoDe(m)}`} x={encima.length === 1 ? 36 : i ? 41 : 33} y={encima.length === 1 ? 49 : 50} width={encima.length === 1 ? 19 : 17} height={encima.length === 1 ? 19 : 17} />
            ))}
            <circle cx={50} cy={11} r={9} fill={TINTA} stroke={NEON[arriba!.color]} strokeWidth={1.8} />
            <Candado x={50} y={10} escala={0.62} />
          </>
        )}
      </svg>
      {estado === 'infectado' && (
        <span className={`${estilos.capa} ${estilos.salta}`} data-capa="bicho">
          <svg className={estilos.arte} viewBox="0 0 60 70" aria-hidden="true">
            <circle cx={43} cy={53} r={15} fill={TINTA} stroke={NEON[arriba!.color]} strokeWidth={1.5} />
            <use href={`#${dibujoDe(arriba!)}`} x={27} y={37} width={32} height={32} />
          </svg>
        </span>
      )}
    </span>
  );
}

/** Siluetas macizas: a 24 px el neón fino se pierde. */
const SILUETAS: Record<ColorArte, string> = {
  rojo: 'M12 6C15 1 23 2 23 9c0 6-7 11-11 14C8 20 1 15 1 9C1 2 9 1 12 6Z',
  verde: 'M8 1h6v4c6-2 10 3 9 9c-1 6-6 9-12 9c-5 0-9-2-8-6s6 0 7-3S6 7 8 5Z',
  azul: 'M12 3c3-3 8-1 8 2c3 0 5 4 3 6c2 3 0 8-3 8c-1 3-5 4-8 2c-3 2-7 1-8-2c-3 0-5-5-3-8c-2-2 0-6 3-6c0-3 5-5 8-2Z',
  amarillo: 'M6 7.5H18C18 2 25.5 3 23.5 9.5L22 12l1.5 2.5C25.5 21 18 22 18 16.5H6C6 22-1.5 21 .5 14.5L2 12L.5 9.5C-1.5 3 6 2 6 7.5Z',
  multi: 'M12 1c5 0 5 4 7 5s5 1 4 6s-3 3-4 6s-2 6-7 5s-5-2-7-5s-4-1-4-6s2-4 4-6s2-5 7-5Z',
  gris: 'M10 1c8 0 13 4 13 8c0 2-5 1-5 3.500s6 2 5 5.500c-1 4-7 6-13 5C4 22 1 17 1 12C1 6 4 1 10 1Z',
};

const INSIGNIAS = {
  infectado: 'M7 0l2 3.500l4-1l-1 4l3 2.500l-3.500 2l.5 4l-4-1.500L5 17l-1.500-3.500l-4 0l1.500-4L-2 7l4-2l0-4l3.500 2Z',
  vacunado: 'M7 0a7.500 7.500 0 1 0 .1 0Z',
  inmunizado: 'M7-1l8 3v6c0 5-4 8-8 10c-4-2-8-5-8-10V2Z',
};

/** La insignia del bicho mutante: con cuernos. */
const CON_CUERNOS = 'M-2-3q2 5 6 5q3-1.500 6 0q4 0 6-5q3 7-1 10q1 9-8 9t-8-9q-4-3-1-10Z';

function Mini({ color, estado, encima }: Vista) {
  const arriba = encima.at(-1);
  return (
    <svg className={estilos.arte} viewBox="0 0 24 24" aria-hidden="true">
      <path d={SILUETAS[color]} fill={relleno(color)} transform={color === 'amarillo' ? 'rotate(-38 12 12) translate(-1.2 -1.2) scale(1.1)' : undefined} />
      <Marca color={color} x={color === 'verde' ? 8 : 6.5} y={color === 'verde' ? 8 : color === 'rojo' ? 5 : 6.5} lado={color === 'verde' ? 10.5 : 11} tinta />
      {estado !== 'libre' && (
        <g transform="translate(13.5 13) scale(.74)">
          <path d={estado === 'infectado' && esFuerte(arriba!) ? CON_CUERNOS : INSIGNIAS[estado]} fill={relleno(arriba!.color)} stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />
          {/* Si lo de encima es de otro color, manda su símbolo; si no, el signo del estado. */}
          {arriba!.color !== color ? (
            <Marca color={arriba!.color} x={2} y={2.5} lado={10} />
          ) : estado === 'inmunizado' ? (
            <Candado x={7} y={6.5} escala={0.6} />
          ) : (
            <path d={estado === 'infectado' ? 'M4 4.500l6 6M10 4.500l-6 6' : 'M7 3.500v8M3 7.500h8'} stroke={TINTA} strokeWidth={2.6} strokeLinecap="round" />
          )}
        </g>
      )}
    </svg>
  );
}
