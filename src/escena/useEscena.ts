// Monta una escena 3D en su propio canvas y la suelta: carga bajo demanda, calidad según el equipo,
// contexto perdido, pestaña oculta y movimiento reducido. Mientras no esté lista (o si no se puede),
// quien la usa muestra su versión 2D.
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { CrearEscena, EscenaBase } from './tipos';

const REDUCIDO = '(prefers-reduced-motion: reduce)';

interface Opciones<E> {
  /** Lista y con tamaño: aquí se le pasa el estado de ese momento. */
  alMontar: (escena: E) => void;
  /** Después de cada cambio de tamaño, también el primero. */
  alMedir?: (escena: E) => void;
  /** Al cambiar, se monta otra. */
  clave?: unknown;
}

export function useEscena<E extends EscenaBase>(
  marco: RefObject<HTMLElement | null>,
  cargar: () => Promise<CrearEscena<E>>,
  opciones: Opciones<E>,
): { escena: RefObject<E | null>; lista: boolean } {
  const escena = useRef<E | null>(null);
  const [lista, ponerLista] = useState(false);
  const actuales = useRef(opciones);
  actuales.current = opciones;

  useEffect(() => {
    const contenedor = marco.current!;
    let cancelado = false;
    let soltar = () => {};

    const montar = async () => {
      const crear = await cargar();
      if (cancelado) return;
      // Un canvas nuevo cada vez: al liberar, el contexto queda inservible.
      const canvas = document.createElement('canvas');
      contenedor.appendChild(canvas);
      const movimiento = window.matchMedia(REDUCIDO);
      const modesto = window.matchMedia('(pointer: coarse)').matches && navigator.hardwareConcurrency <= 4;
      let creada: E;
      try {
        creada = await crear(canvas, {
          calidad: modesto ? 'baja' : 'alta',
          movimientoReducido: movimiento.matches,
          rendirse: () => soltar(),
        });
      } catch {
        canvas.remove();
        return;
      }
      const medir = () => {
        creada.redimensionar();
        actuales.current.alMedir?.(creada);
      };
      const observador = new ResizeObserver(medir);
      const alCambiarMovimiento = () => creada.reducirMovimiento(movimiento.matches);
      const alCambiarVista = () => creada.pausar(document.hidden);
      const alPerder = () => soltar();
      soltar = () => {
        soltar = () => {};
        observador.disconnect();
        movimiento.removeEventListener('change', alCambiarMovimiento);
        document.removeEventListener('visibilitychange', alCambiarVista);
        canvas.removeEventListener('webglcontextlost', alPerder);
        creada.liberar();
        canvas.remove();
        escena.current = null;
        ponerLista(false);
      };
      // Pudo desmontarse mientras se creaba.
      if (cancelado) return soltar();
      canvas.addEventListener('webglcontextlost', alPerder);
      movimiento.addEventListener('change', alCambiarMovimiento);
      document.addEventListener('visibilitychange', alCambiarVista);
      escena.current = creada;
      creada.pausar(document.hidden);
      medir();
      actuales.current.alMontar(creada);
      observador.observe(canvas);
      // Para las pruebas: el build no lo incluye.
      if (import.meta.env.DEV) Object.assign(contenedor, { escena: creada });
      ponerLista(true);
    };
    // Sin el archivo de la escena se sigue en 2D.
    montar().catch(() => {});

    return () => {
      cancelado = true;
      soltar();
    };
  }, [opciones.clave]);

  return { escena, lista };
}
