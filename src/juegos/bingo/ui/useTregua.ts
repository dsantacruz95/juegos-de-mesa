// Contra el doble toque: un botón que aparece o cambia de sentido bajo el dedo tarda un momento en valer.
import { useEffect, useState } from 'react';

const NADA = Symbol();

export function useTregua(clave: unknown, ms = 600, alMontar = true): boolean {
  const [lista, poner] = useState<unknown>(alMontar ? NADA : clave);
  useEffect(() => {
    if (Object.is(lista, clave)) return;
    const id = setTimeout(() => poner(() => clave), ms);
    return () => clearTimeout(id);
  }, [clave, lista, ms]);
  return Object.is(lista, clave);
}
