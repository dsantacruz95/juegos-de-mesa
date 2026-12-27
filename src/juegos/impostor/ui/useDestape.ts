// El gesto de la carta. El secreto existe en la página solo mientras `visible`.
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export const VOLTEO_MS = 260;
/** El texto entra a media vuelta: antes solo se ve el dorso. */
const TEXTO_MS = VOLTEO_MS / 2;
/** Menos que esto no cuenta como haberla visto. */
export const VISTA_MS = 500;
/** Se tapa sola: cierra el modo "Mostrar" y cubre un "soltar" que el navegador no avise. */
export const TOPE_MS = 10_000;
/** Cuánto puede salirse el dedo de la carta, en px. */
const MARGEN = 24;

/** Quién la tiene destapada: un dedo, una tecla o el botón "Mostrar". */
type Mano = number | string;

export function useDestape(alVer: () => void) {
  const zona = useRef<HTMLButtonElement>(null);
  const mano = useRef<Mano | null>(null);
  const desde = useRef<number | null>(null);
  const relojes = useRef<number[]>([]);
  const aviso = useRef(alVer);
  aviso.current = alVer;
  const [presionada, ponerPresionada] = useState(false);
  const [visible, ponerVisible] = useState(false);

  const destapar = (quien: Mano): boolean => {
    if (mano.current !== null) return false;
    mano.current = quien;
    ponerPresionada(true);
    relojes.current = [
      window.setTimeout(() => {
        desde.current = performance.now();
        ponerVisible(true);
      }, TEXTO_MS),
      window.setTimeout(() => tapar(), TOPE_MS),
    ];
    return true;
  };

  /** Sin `quien`, tapa pase lo que pase. */
  const tapar = (quien?: Mano): void => {
    if (mano.current === null || (quien !== undefined && quien !== mano.current)) return;
    mano.current = null;
    relojes.current.forEach(clearTimeout);
    const vista = desde.current !== null && performance.now() - desde.current >= VISTA_MS;
    desde.current = null;
    // Ahora mismo: con la página ocultándose, un pintado normal de React puede no llegar.
    flushSync(() => {
      ponerVisible(false);
      ponerPresionada(false);
    });
    if (vista) aviso.current();
  };

  useEffect(() => {
    const cerrar = () => tapar();
    const alOcultar = () => document.hidden && tapar();
    const giro = matchMedia('(orientation: portrait)');
    window.addEventListener('blur', cerrar);
    window.addEventListener('pagehide', cerrar);
    document.addEventListener('visibilitychange', alOcultar);
    giro.addEventListener('change', cerrar);
    // Con `passive: false`: así iPhone no abre la lupa ni selecciona, y Android no abre su menú.
    const boton = zona.current;
    const quieto = (e: TouchEvent) => e.preventDefault();
    boton?.addEventListener('touchstart', quieto, { passive: false });
    return () => {
      window.removeEventListener('blur', cerrar);
      window.removeEventListener('pagehide', cerrar);
      document.removeEventListener('visibilitychange', alOcultar);
      giro.removeEventListener('change', cerrar);
      boton?.removeEventListener('touchstart', quieto);
      relojes.current.forEach(clearTimeout);
      mano.current = null;
    };
  }, []);

  const gesto = {
    ref: zona,
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0 || !destapar(e.pointerId)) return;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      // Con el puntero capturado no hay `pointerleave`: se mide.
      const r = e.currentTarget.getBoundingClientRect();
      const fuera =
        e.clientX < r.left - MARGEN || e.clientX > r.right + MARGEN || e.clientY < r.top - MARGEN || e.clientY > r.bottom + MARGEN;
      if (fuera) tapar(e.pointerId);
    },
    onPointerUp: (e: React.PointerEvent) => tapar(e.pointerId),
    onPointerCancel: (e: React.PointerEvent) => tapar(e.pointerId),
    onLostPointerCapture: (e: React.PointerEvent) => tapar(e.pointerId),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (!e.repeat) destapar(e.key);
    },
    onKeyUp: (e: React.KeyboardEvent) => tapar(e.key),
    onBlur: () => tapar(),
  };
  return { presionada, visible, gesto, destapar, tapar };
}
