// Monta la escena 3D detrás de la pantalla y le pasa lo que hay que pintar. No sabe de palabras ni de
// roles. Mientras carga, sin WebGL 2 o con el contexto perdido, la ronda muestra el naipe 2D.
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useEscena } from '../../../escena/useEscena';
import type { Escena, EstadoEscena } from './tipos';

export const cargarEscena = () => import('./escena').then((m) => m.crearEscena);

interface Props {
  className: string;
  estado: EstadoEscena;
  /** La caja HTML donde cae la carta, y el texto que gira con ella. */
  caja: HTMLElement | null;
  capa: HTMLElement | null;
  /** Para lo que cambia a cada cuadro: inclinación y carga. */
  control: RefObject<Escena | null>;
  alEstar: (lista: boolean) => void;
}

export function Escenario({ className, estado, caja, capa, control, alEstar }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const actual = useRef({ estado, caja, capa });
  actual.current = { estado, caja, capa };

  const { escena, lista } = useEscena<Escena>(marco, cargarEscena, {
    alMedir: (creada) => actual.current.caja && creada.medir(actual.current.caja),
    alMontar: (creada) => {
      creada.actualizar(actual.current.estado);
      creada.seguir(actual.current.capa);
    },
  });

  useLayoutEffect(() => {
    control.current = lista ? escena.current : null;
    alEstar(lista);
  }, [lista]);

  const { turno, faltan, destapada, alza, revelada } = estado;
  useLayoutEffect(() => escena.current?.actualizar(estado), [turno, faltan, destapada, alza, revelada]);
  useLayoutEffect(() => escena.current?.seguir(capa), [capa, lista]);
  // Cada pintado puede haber movido la caja (otra fase, otro texto).
  useLayoutEffect(() => {
    if (caja) escena.current?.medir(caja);
  });
  useEffect(() => {
    if (!caja) return;
    const medir = () => escena.current?.medir(caja);
    const observador = new ResizeObserver(medir);
    observador.observe(caja);
    window.addEventListener('scroll', medir, true);
    return () => {
      observador.disconnect();
      window.removeEventListener('scroll', medir, true);
    };
  }, [caja]);

  return <div ref={marco} className={className} data-escena={lista ? '3d' : '2d'} aria-hidden="true" />;
}
