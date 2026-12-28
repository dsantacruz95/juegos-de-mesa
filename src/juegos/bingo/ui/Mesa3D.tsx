// La escena 3D de BINGO sobre una pantalla. Los huecos se marcan con `data-zona` (Objetivo, Bolilla y
// Bombo ya lo traen) y las casillas con `data-casilla`. El canvas va en z-index 1: textos y botones de
// la pantalla van en 2 y los fondos, sin z-index. `data-escena="3d|2d"` elige qué se ve.
import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { useEscena } from '../../../escena/useEscena';
import { COLORES, css } from '../escena/colores';
import type { EscenaBingo, EstadoEscena, Zona, Zonas } from '../escena/tipos';
import estilos from './Mesa3D.module.css';

interface Props {
  estado: EstadoEscena;
  /** Arma el bombo desde el principio (la espera del cantador), aunque aún no tenga su hueco. */
  conBombo?: boolean;
  className?: string;
  children: ReactNode;
}

export function medirZonas(pagina: HTMLElement, marco: HTMLElement): Zonas {
  const origen = marco.getBoundingClientRect();
  const zona = (e: Element): Zona => {
    const r = e.getBoundingClientRect();
    return { x: r.left - origen.left, y: r.top - origen.top, ancho: r.width, alto: r.height };
  };
  const zonas: Zonas = {};
  for (const e of pagina.querySelectorAll<HTMLElement>('[data-zona]')) {
    const medida = zona(e);
    if (medida.ancho) zonas[e.dataset.zona as 'objetivo' | 'bolilla' | 'bombo'] = medida;
  }
  const casillas = pagina.querySelectorAll('[data-casilla]');
  if (casillas.length === 25) zonas.casillas = [...casillas].map(zona);
  return zonas;
}

export function Mesa3D({ estado, conBombo, className = '', children }: Props) {
  const pagina = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const actual = useRef(estado);
  actual.current = estado;

  // Al desmontarse, la observación del tamaño llega con la pantalla ya retirada.
  const colocar = (escena: EscenaBingo) => pagina.current && marco.current && escena.colocar(medirZonas(pagina.current, marco.current));
  const { escena, lista } = useEscena<EscenaBingo>(
    marco,
    () =>
      import('../escena/escena').then(
        ({ crearEscena }) =>
          (canvas, opciones) =>
            crearEscena(canvas, opciones, conBombo || !!pagina.current?.querySelector('[data-zona="bombo"]')),
      ),
    {
      alMedir: colocar,
      alMontar: (creada) => {
        creada.actualizar(actual.current);
        creada.dibujar();
      },
    },
  );

  const { objetivo, bolilla, marcas, pendientes, fuera, repite } = estado;
  useLayoutEffect(() => escena.current?.actualizar(estado), [objetivo, bolilla?.clave, marcas, pendientes, fuera.join(), repite]);
  // Cada render puede mover los huecos (un aviso de dos líneas) sin cambiar el tamaño del canvas.
  useLayoutEffect(() => {
    if (escena.current) colocar(escena.current);
  });
  // Y también lo que cambia por dentro sin volver a pintar este componente.
  useEffect(() => {
    let pendiente = 0;
    const observador = new MutationObserver(() => {
      pendiente ||= requestAnimationFrame(() => {
        pendiente = 0;
        if (escena.current) colocar(escena.current);
      });
    });
    observador.observe(pagina.current!, { subtree: true, childList: true, characterData: true, attributes: true });
    return () => {
      observador.disconnect();
      cancelAnimationFrame(pendiente);
    };
  }, []);

  return (
    <div ref={pagina} className={`${estilos.pagina} ${className}`} data-escena={lista ? '3d' : '2d'}>
      {children}
      <Lienzo marco={marco} />
    </div>
  );
}

const Lienzo = ({ marco }: { marco: RefObject<HTMLDivElement | null> }) => <div ref={marco} className={estilos.lienzo} aria-hidden="true" />;

/** La ficha 2D de una casilla, entre el papel y el número (que va en z-index 1 o más). */
export function Ficha({ fase, centro }: { fase: 'puesta' | 'aire' | null; centro?: boolean }) {
  return <span className={estilos.ficha} data-fase={fase ?? 'nada'} data-centro={centro || undefined} aria-hidden="true" />;
}

// Posiciones fijas y sin números: el bombo 2D no dice nada de lo que salió.
const PELOTAS = [
  [62, 132], [82, 138], [102, 141], [122, 137], [140, 130], [52, 114], [72, 118], [92, 122], [112, 120], [132, 112],
  [150, 110], [64, 98], [86, 102], [104, 104], [124, 96], [142, 92], [78, 82], [110, 82], [96, 66],
] as const;

/** El hueco del bombo, con su dibujo 2D. */
export function Bombo({ className = '' }: { className?: string }) {
  return (
    <div className={`${estilos.bombo} ${className}`} data-zona="bombo" aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <path className={estilos.poste} d="M22 96V176M178 96V176" />
        <ellipse className={estilos.base} cx="100" cy="178" rx="88" ry="13" />
        <path className={estilos.boca} d="M88 160h24l3 14H85z" />
        {PELOTAS.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r="11" fill={css(COLORES[(i * 3) % 5]!)} />
            <circle cx={x - 2} cy={y - 2} r="5.5" fill="#fff" />
          </g>
        ))}
        <g className={estilos.aros}>
          <circle cx="100" cy="90" r="72" />
          <ellipse cx="100" cy="90" rx="72" ry="24" />
          <ellipse cx="100" cy="90" rx="72" ry="52" />
          <ellipse cx="100" cy="90" rx="34" ry="72" />
        </g>
        <path className={estilos.boca} d="M14 90h16M170 90h16" />
      </svg>
    </div>
  );
}
