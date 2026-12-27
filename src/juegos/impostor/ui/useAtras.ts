import { useLayoutEffect, useRef } from 'react';

/** "Atrás" no saca de la ronda: una entrada propia del historial lo recibe y se pregunta. */
export function useAtras(activo: boolean, alVolver: () => void): void {
  const aviso = useRef(alVolver);
  aviso.current = alVolver;
  useLayoutEffect(() => {
    if (!activo) return;
    const tope = () => history.pushState({ ronda: true }, '');
    // Tras recargar, el tope sigue puesto.
    if (!(history.state as { ronda?: boolean } | null)?.ronda) tope();
    const alIr = () => {
      tope();
      aviso.current();
    };
    window.addEventListener('popstate', alIr);
    return () => window.removeEventListener('popstate', alIr);
  }, [activo]);
}
