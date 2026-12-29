// El paso de una pantalla a otra, con la transición del navegador donde la haya. Sin ella, el cambio es inmediato.
import { flushSync } from 'react-dom';

export function conTransicion(cambiar: () => void): void {
  if (!document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return cambiar();
  // Si no se pudo animar (otra empezó, la pestaña se ocultó), el cambio se hace igual.
  document.startViewTransition(() => flushSync(cambiar)).ready.catch(() => {});
}
