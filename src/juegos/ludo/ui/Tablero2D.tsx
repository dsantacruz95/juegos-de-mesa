// El tablero sin WebGL: mismo guion, mismas casillas y mismos botones. También es lo que se ve mientras carga la escena.
import { useEffect, useReducer } from 'react';
import { ESTRELLA, TONOS } from '../escena/colores';
import { reparto } from '../escena/reparto';
import type { Elegible, EstadoEscena } from '../escena/tipos';
import type { Pose } from '../guion';
import { BASE, claveDeSitio, esSegura, girar, lugarDe, RECORRIDO, ULTIMA_DEL_RECORRIDO, type Color, type Numero, type Punto } from '../motor';
import estilos from './Tablero2D.module.css';

const LUGARES = [0, 1, 2, 3] as const;
const TIC_MS = 90;
/** Medio lado del dibujo, en casillas. */
export const MEDIO = 8;

const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const Trazo = ({ d, en: [x, y], lado, giro = 0, color }: { d: string; en: Punto; lado: number; giro?: number; color: string }) => (
  <path d={d} fill={color} transform={`translate(${x} ${y}) rotate(${giro}) scale(${lado / 64}) translate(-32 -32)`} />
);

const sinMovimiento = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Dónde está una pose, en casillas; en el aire, la altura sube el dibujo. */
function sitioDe(pose: Pose, frente: Color): { en: Punto; alto: number } {
  const lugar = (avance: number) => girar(lugarDe(pose.color, pose.ficha, avance), -frente);
  if (pose.gesto === 'quieta' || pose.gesto === 'llega' || sinMovimiento()) return { en: lugar(pose.a), alto: 0 };
  if (pose.gesto === 'camina') return { en: lugar(pose.de + Math.round(pose.p * (pose.a - pose.de))), alto: 0 };
  const [[x0, y0], [x1, y1]] = [lugar(pose.de), lugar(pose.a)];
  return { en: [x0 + (x1 - x0) * pose.p, y0 + (y1 - y0) * pose.p], alto: 6 * pose.p * (1 - pose.p) };
}

export function Tablero2D({ estado, ahora }: { estado: EstadoEscena; ahora: () => number }) {
  const { porCasa, frente, mesa, turno, elegibles, senalada } = estado;
  const cuadro = estado.cuadro(ahora());
  const [, tic] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (cuadro.libre) return;
    const id = setInterval(tic, TIC_MS);
    return () => clearInterval(id);
  }, [cuadro.libre]);

  const casaEn = (lugar: number) => ((lugar + frente) % 4) as Color;
  const enCasa = (lugar: number, ficha: number, avance: number) => girar(lugarDe(0, ficha, avance), lugar);
  const giroDe = (lugar: number) => (mesa ? lugar * 90 : 0);
  const juntas = (p: Pose) => {
    const clave = p.gesto === 'quieta' && claveDeSitio(p.color, p.a);
    return clave ? cuadro.poses.filter((o) => o.gesto === 'quieta' && claveDeSitio(o.color, o.a) === clave) : [p];
  };
  const losa = ([x, y]: Punto, color: string, clave: string) => (
    <rect key={clave} x={x - 0.45} y={y - 0.45} width={0.9} height={0.9} rx={0.17} fill={color} stroke="rgb(255 255 255 / 22%)" strokeWidth={0.05} />
  );

  return (
    <svg className={estilos.tablero} viewBox={`${-MEDIO} ${-MEDIO} ${MEDIO * 2} ${MEDIO * 2}`} aria-hidden="true">
      <rect className={estilos.base} x={-7.8} y={-7.8} width={15.6} height={15.6} rx={1.4} />
      {RECORRIDO.map((p, i) => losa(girar(p, -frente), css(i % 13 === 0 ? TONOS[(i / 13) as Color].solido : esSegura(i) ? 0x6a5ce0 : 0x3a3196), `r${i}`))}
      {RECORRIDO.map((p, i) => esSegura(i) && i % 13 > 0 && <Trazo key={i} d={ESTRELLA} en={girar(p, -frente)} lado={0.7} color="#fff" />)}
      {LUGARES.map((lugar) => {
        const { neon, solido, trazo } = TONOS[casaEn(lugar)];
        const [x, y] = girar([-4.5, 4.5], lugar);
        return (
          <g key={lugar}>
            <rect x={x - 2.8} y={y - 2.8} width={5.6} height={5.6} rx={1} fill={css(solido)} />
            <rect x={x - 2.35} y={y - 2.35} width={4.7} height={4.7} rx={0.8} fill="#1b1246" stroke={neon} strokeWidth={turno === casaEn(lugar) ? 0.2 : 0.08} />
            <Trazo d={trazo} en={[x, y]} lado={1.4} giro={giroDe(lugar)} color={css(solido)} />
            {Array.from({ length: porCasa }, (_, i) => {
              const [nx, ny] = enCasa(lugar, i, BASE);
              return <circle key={i} cx={nx} cy={ny} r={0.6} fill="#0c0726" stroke={neon} strokeWidth={0.09} />;
            })}
            {[1, 2, 3, 4, 5].map((k) => losa(enCasa(lugar, 0, ULTIMA_DEL_RECORRIDO + k), css(solido), `p${k}`))}
            <Trazo d={trazo} en={enCasa(lugar, 0, 0)} lado={0.62} giro={giroDe(lugar)} color="#fff" />
            <path d="M0 0L1.45 1.45L-1.45 1.45Z" transform={`rotate(${lugar * 90})`} fill={css(solido)} stroke="#120a36" strokeWidth={0.12} />
          </g>
        );
      })}
      {elegibles.map((e) => (
        <Destino key={e.ficha} elegible={e} frente={frente} tenue={senalada !== null && senalada !== e.ficha} />
      ))}
      {cuadro.poses.map((p) => {
        const vecinas = juntas(p);
        const { x, z, escala } = reparto(vecinas.indexOf(p), vecinas.map((v) => v.color));
        const { en, alto } = sitioDe(p, frente);
        const { solido, trazo } = TONOS[p.color];
        const lugar = (p.color - frente + 4) % 4;
        return (
          <g
            key={`${p.color}${p.ficha}`}
            className={estilos.ficha}
            data-elegible={elegibles.some((e) => e.color === p.color && e.ficha === p.ficha) || undefined}
            style={{ transform: `translate(${en[0] + x}px, ${en[1] + z - alto}px) scale(${escala})` }}
          >
            <circle r={0.42} fill={css(solido)} stroke="#fff" strokeWidth={0.09} />
            <Trazo d={trazo} en={[0, 0]} lado={0.5} giro={giroDe(lugar)} color="#fff" />
          </g>
        );
      })}
    </svg>
  );
}

function Destino({ elegible: { color, ficha, a }, frente, tenue }: { elegible: Elegible; frente: Color; tenue: boolean }) {
  const [x, y] = girar(lugarDe(color, ficha, a), -frente);
  return <circle className={estilos.destino} cx={x} cy={y} r={0.52} stroke={TONOS[color].neon} opacity={tenue ? 0.3 : 1} />;
}

const PUNTOS: Record<Numero, readonly Punto[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** El dado sin WebGL: gira mientras rueda y no enseña el número hasta parar. */
export function Dado2D({ n, rueda: rodando }: { n: Numero | null; rueda: boolean }) {
  // Con movimiento reducido no rueda: enseña el número de una vez.
  const rueda = rodando && !sinMovimiento();
  return (
    <svg className={estilos.dado} viewBox="-3 -3 6 6" data-rueda={rueda || undefined} aria-hidden="true">
      <rect x={-1.9} y={-1.9} width={3.8} height={3.8} rx={0.8} fill="#fff" />
      {!rueda && n && PUNTOS[n].map(([x, y]) => <circle key={`${x}${y}`} cx={x * 1.05} cy={y * 1.05} r={n === 1 ? 0.55 : 0.37} fill={n === 1 ? '#c01c8f' : '#36208f'} />)}
    </svg>
  );
}
