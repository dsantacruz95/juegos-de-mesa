// El marco de todas las pantallas que rodean a una partida: el ambiente del juego, la barra de arriba y su personaje.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { PUBLICADOS } from '../catalogo';
import { useMedia } from './ganchos';
import { useMarca, type Animo } from './identidad';
import estilos from './Marco.module.css';
import { Cabeza } from './viti/Cabeza';

/** Dónde flota cada pieza, en % de la pantalla; lejos del centro, que es donde se lee. */
const SITIOS = [
  [3, 20, 92],
  [84, 13, 104],
  [88, 60, 84],
  [2, 66, 110],
  [70, 84, 70],
  [22, 88, 64],
] as const;

export const estiloDeMarca = ({ tono, apoyo }: { tono: string; apoyo: string }) => ({ '--tono': tono, '--apoyo': apoyo }) as CSSProperties;

function Ambiente() {
  const { piezas } = useMarca();
  // Al pasar de una pantalla a otra, lo que flota sigue por donde iba.
  const [reloj] = useState(() => performance.now() / 1000);
  return (
    <div className={estilos.ambiente} aria-hidden="true">
      <div className={estilos.suelo}>
        <i style={{ animationDelay: `${-(reloj % 6)}s` }} />
      </div>
      {SITIOS.map(([x, y, lado], i) => (
        <span
          key={x}
          className={estilos.flota}
          style={{ left: `${x}%`, top: `${y}%`, width: lado, height: lado, animationDuration: `${9 + i * 2}s`, animationDelay: `${-reloj - i * 3}s` }}
        >
          {piezas[i % piezas.length]}
        </span>
      ))}
    </div>
  );
}

/** El emblema y el nombre del juego: dónde se está. */
export function Insignia() {
  const { emblema, nombre } = useMarca();
  return (
    <span className={estilos.insignia}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <path d={emblema} />
      </svg>
      {nombre}
    </span>
  );
}

/** El enlace de siempre para irse, con Viti y los otros juegos asomándose. */
export function Volver({ href = '../', texto = 'Otros juegos' }: { href?: string; texto?: string }) {
  const { id } = useMarca();
  const otros = href === '../' ? PUBLICADOS.filter((j) => j.id !== id).slice(0, 3) : [];
  return (
    <a className={estilos.volver} href={href}>
      <span className={estilos.flecha}>←</span> {texto}
      {otros.length > 0 && (
        <span className={estilos.monedas} aria-hidden="true">
          <svg className={estilos.guino} viewBox="-4 -6 108 108">
            <Cabeza ojos="guino" boca="picaro" cejas="picaro" />
          </svg>
          {otros.map((j) => (
            <svg key={j.id} viewBox="-14 -14 92 92" style={{ '--moneda': j.tono } as CSSProperties}>
              <path d={j.emblema} />
            </svg>
          ))}
        </span>
      )}
    </a>
  );
}

interface Props {
  children: ReactNode;
  /** Arriba a la izquierda: cómo irse. Sin esto va la insignia, como dentro de una sala, de la que se sale con su botón. */
  volver?: ReactNode;
  /** Arriba a la derecha; por defecto la insignia, si la izquierda está ocupada. */
  derecha?: ReactNode;
  className?: string;
}

export function Marco({ children, volver, derecha, className = '' }: Props) {
  const marca = useMarca();
  // Cada pantalla empieza arriba, aunque se venga del final de otra; así volver está siempre a la vista.
  // Entre llaves: en Chrome `scrollTo` devuelve una promesa, y React la tomaría por la limpieza del efecto.
  useLayoutEffect(() => {
    scrollTo(0, 0);
  }, []);
  return (
    <div className={estilos.marco} style={estiloDeMarca(marca)}>
      <Ambiente />
      <header className={estilos.barra}>
        {volver ?? <Insignia />}
        {derecha ?? (volver ? <Insignia /> : null)}
      </header>
      <main className={`${estilos.cuerpo} ${className}`}>{children}</main>
    </div>
  );
}

/** El personaje en su pedestal. Salta cada vez que cambia `salto`, menos al aparecer. */
export function Figura({ animo = 'normal', salto, objeto, className = '' }: { animo?: Animo; salto?: unknown; objeto?: ReactNode; className?: string }) {
  const { Personaje, id } = useMarca();
  const quieto = useMedia('(prefers-reduced-motion: reduce)');
  const cuerpo = useRef<HTMLSpanElement>(null);
  const visto = useRef(salto);
  useEffect(() => {
    if (visto.current === salto) return;
    visto.current = salto;
    if (quieto || document.hidden) return;
    cuerpo.current?.animate(
      [
        { transform: 'none' },
        { offset: 0.18, transform: 'translateY(6%) scale(1.14, 0.84)' },
        { offset: 0.45, transform: 'translateY(-26%) scale(0.94, 1.12) rotate(-7deg)' },
        { offset: 0.72, transform: 'translateY(3%) scale(1.1, 0.9)' },
        { transform: 'none' },
      ],
      { duration: 750, easing: 'ease-in-out' },
    );
  }, [salto]);
  return (
    <div className={`${estilos.figura} ${className}`} data-animo={animo} style={{ viewTransitionName: `emblema-${id}` }} aria-hidden="true">
      <span ref={cuerpo} className={estilos.personaje}>
        <span className={estilos.respira}>
          <Personaje animo={animo} />
        </span>
      </span>
      {objeto && <span className={estilos.objeto}>{objeto}</span>}
    </div>
  );
}
