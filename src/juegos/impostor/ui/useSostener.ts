// "Revelar": hay que sostenerlo. Un toque corto no hace nada.
import { useEffect, useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

export const REVELAR_MS = 1_500;
/** Cuánto puede salirse el dedo del botón, en px. */
const MARGEN = 24;

/**
 * Al completar, el dedo sigue puesto y debajo ya hay otros botones: el clic de soltarlo no es para
 * ellos. Vale hasta el siguiente toque; los clics sin puntero (teclado, lector) pasan siempre.
 */
function ignorarClicAlSoltar(): void {
  const clic = (e: globalThis.MouseEvent) => {
    if (e.detail === 0) return;
    e.preventDefault();
    e.stopPropagation();
    quitar();
  };
  const quitar = () => {
    window.removeEventListener('click', clic, true);
    window.removeEventListener('pointerdown', quitar, true);
  };
  window.addEventListener('click', clic, true);
  window.addEventListener('pointerdown', quitar, true);
}

export function useSostener(alAvanzar: (parte: number) => void, alCompletar: () => void, alPreguntar: () => void) {
  const dedo = useRef<number | null>(null);
  const cuadro = useRef(0);

  const soltar = () => {
    if (dedo.current === null) return;
    dedo.current = null;
    cancelAnimationFrame(cuadro.current);
    alAvanzar(0);
  };
  useEffect(() => {
    window.addEventListener('blur', soltar);
    document.addEventListener('visibilitychange', soltar);
    return () => {
      window.removeEventListener('blur', soltar);
      document.removeEventListener('visibilitychange', soltar);
      cancelAnimationFrame(cuadro.current);
    };
  }, []);

  return {
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || dedo.current !== null) return;
      dedo.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      const desde = performance.now();
      const paso = () => {
        const parte = Math.min(1, (performance.now() - desde) / REVELAR_MS);
        alAvanzar(parte);
        if (parte < 1) cuadro.current = requestAnimationFrame(paso);
        else {
          dedo.current = null;
          ignorarClicAlSoltar();
          alCompletar();
        }
      };
      paso();
    },
    onPointerUp: soltar,
    onPointerCancel: soltar,
    onLostPointerCapture: soltar,
    onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
      // Con el puntero capturado no hay `pointerleave`: se mide.
      const r = e.currentTarget.getBoundingClientRect();
      const fuera =
        e.clientX < r.left - MARGEN || e.clientX > r.right + MARGEN || e.clientY < r.top - MARGEN || e.clientY > r.bottom + MARGEN;
      if (fuera) soltar();
    },
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    // Por teclado no se sostiene: se confirma.
    onKeyDown: (e: KeyboardEvent) => {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat) return;
      e.preventDefault();
      alPreguntar();
    },
  };
}
