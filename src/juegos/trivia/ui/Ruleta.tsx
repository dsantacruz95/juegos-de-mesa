// La ruleta: en 3D cuando está lista y, mientras tanto o si no se puede, dibujada. Las dos siguen el mismo giro.
import { useEffect, useRef, useState } from 'react';
import { useEscena } from '../../../escena/useEscena';
import { useMedia } from '../../../ui/ganchos';
import type { EscenaRuleta } from '../escena/escena';
import { anguloEn, finDe, REPOSO, RUEDA_MS, type Giro } from '../escena/giro';
import { BANDA } from '../materias';
import { RULETA, type Casilla } from '../motor';
import { Personaje } from './Personaje';
import estilos from './Ruleta.module.css';
import * as sonido from './sonido';

interface Props {
  /** `inicio`, en la hora de quien dirige. */
  giro: (Giro & { inicio: number }) | null;
  tiempo(): number;
  /** Ya se puede girar desde esta pantalla: se mece. */
  invita: boolean;
  oculta: boolean;
}

export function Ruleta({ giro, tiempo, invita, oculta }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const rueda = useRef<SVGGElement>(null);
  const quieta = useMedia('(prefers-reduced-motion: reduce)');
  const [paro, parar] = useState(false);
  const clave = giro && `${giro.semilla}:${giro.casilla}`;

  /** Con la hora de esta pantalla, para que un ajuste del reloj a medio giro no dé un salto. */
  const desde = useRef({ clave, t: 0 });
  if (giro && (desde.current.clave !== clave || !desde.current.t)) desde.current = { clave, t: performance.now() - (tiempo() - giro.inicio) };

  const mostrar = (escena: EscenaRuleta | null) => escena?.mostrar({ giro, desde: desde.current.t, invita, visible: !oculta });
  const { escena, lista } = useEscena<EscenaRuleta>(
    marco,
    () => import('../escena/escena').then((m) => (canvas, opciones) => m.crearEscena(canvas, opciones, dibujosDe(marco.current!))),
    { alMontar: mostrar },
  );
  useEffect(() => mostrar(escena.current), [clave, invita, oculta]);

  useEffect(() => {
    parar(false);
    if (!giro) return;
    const va = performance.now() - desde.current.t;
    const callar = quieta || oculta ? () => {} : sonido.giro(giro, va);
    const id = setTimeout(() => {
      parar(true);
      if (va < RUEDA_MS && !oculta) sonido.paro();
    }, Math.max(0, RUEDA_MS - va));
    return () => {
      callar();
      clearTimeout(id);
    };
  }, [clave]);

  // La dibujada solo se mueve si es la que se ve.
  const reposa = giro && paro ? finDe(giro) : REPOSO;
  useEffect(() => {
    if (lista || oculta) return;
    const poner = (angulo: number) => rueda.current!.setAttribute('transform', `rotate(${(-angulo * 180) / Math.PI})`);
    if (!giro || quieta || paro) return poner(reposa);
    let cuadro = requestAnimationFrame(function mover() {
      poner(anguloEn(giro, performance.now() - desde.current.t));
      cuadro = requestAnimationFrame(mover);
    });
    return () => cancelAnimationFrame(cuadro);
  }, [clave, lista, oculta, quieta, paro]);

  const cayo = giro && paro ? RULETA[giro.casilla] : null;
  return (
    <div ref={marco} className={estilos.ruleta} data-lista={lista || undefined} data-paro={cayo ?? undefined} hidden={oculta} aria-hidden="true">
      <svg viewBox="-100 -106 200 208" className={estilos.dibujada}>
        <circle r="97" fill="#4a38b0" stroke="#ff9a3c" strokeWidth="2" />
        <circle r="90" fill="none" stroke="#6a55e0" strokeWidth="9" />
        <g ref={rueda} transform={`rotate(${(-REPOSO * 180) / Math.PI})`}>
          {RULETA.map((casilla, i) => (
            <Cuna key={casilla} casilla={casilla} lugar={i} apagada={!!cayo && cayo !== casilla} />
          ))}
        </g>
        {Array.from({ length: 24 }, (_, i) => {
          const a = (i / 24) * 2 * Math.PI;
          return <circle key={i} cx={90 * Math.cos(a)} cy={90 * Math.sin(a)} r="2.800" fill={i % 2 ? '#b98a35' : '#fff0b8'} />;
        })}
        <circle r="22" fill="#ff9a3c" stroke="#fff" strokeWidth="4" />
        <text y="10" textAnchor="middle" fontSize="30" fontWeight="900" fill="#fff" stroke="#0b0718" strokeWidth="5" paintOrder="stroke" strokeLinejoin="round">
          ?
        </text>
        <path d="M0-74Q-10-90-13-97Q-13-105 0-105Q13-105 13-97Q10-90 0-74Z" fill="#fff" stroke="#0b0718" strokeWidth="2.500" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

const MEDIO = Math.PI / RULETA.length;
/** En el dibujo la altura crece hacia abajo: los ángulos van al revés que en la escena. */
function Cuna({ casilla, lugar, apagada }: { casilla: Casilla; lugar: number; apagada: boolean }) {
  const [a, b] = [-lugar * 2 * MEDIO, -(lugar + 1) * 2 * MEDIO];
  const medio = (a + b) / 2;
  return (
    <g opacity={apagada ? 0.35 : 1}>
      <path
        d={`M0 0L${84 * Math.cos(a)} ${84 * Math.sin(a)}A84 84 0 0 0 ${84 * Math.cos(b)} ${84 * Math.sin(b)}Z`}
        fill={BANDA[casilla].color}
        stroke="#0b0718"
        strokeWidth="2"
      />
      <g transform={`rotate(${(medio * 180) / Math.PI + 90}) translate(-20 -74)`}>
        <svg width="40" height="41.400" viewBox="-6 -8 112 116" overflow="visible">
          <Personaje de={casilla} />
        </svg>
      </g>
    </g>
  );
}

/** La escena los toma de los que ya están dibujados aquí. */
function dibujosDe(marco: HTMLElement): Record<string, string> {
  const textos = new XMLSerializer();
  return Object.fromEntries(
    [...marco.querySelectorAll<SVGElement>('[data-personaje]')].map((original) => {
      const copia = original.cloneNode(true) as SVGElement;
      copia.setAttribute('width', '336');
      copia.setAttribute('height', '348');
      return [copia.dataset.personaje!, textos.serializeToString(copia)];
    }),
  );
}
