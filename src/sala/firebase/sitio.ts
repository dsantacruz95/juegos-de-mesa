// La sesión que usan las páginas. En desarrollo va al emulador, salvo con `--mode real`;
// en el build `DEV` es falso y el emulador desaparece del paquete.
import type { Sesion } from './sesion';

let actual: Promise<Sesion> | null = null;

/** Una sola sesión para transporte y directorio; si falla, el siguiente intento empieza de nuevo. */
export function sesionDelSitio(): Promise<Sesion> {
  actual ??= (
    import.meta.env.DEV && import.meta.env.MODE !== 'real'
      ? import('./emulador').then((m) => m.sesionDeEmulador())
      : import('./produccion').then((m) => m.sesionDeProduccion())
  ).catch((error: unknown) => {
    actual = null;
    throw error;
  });
  return actual;
}
