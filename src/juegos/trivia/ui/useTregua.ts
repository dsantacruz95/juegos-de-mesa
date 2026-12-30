import { useEffect, useState } from 'react';

/** Contra el doble toque: un botón que aparece bajo el dedo tarda un momento en valer. */
export function useTregua(clave: unknown, ms: number): boolean {
  const [lista, poner] = useState(false);
  useEffect(() => {
    poner(false);
    const id = setTimeout(() => poner(true), ms);
    return () => clearTimeout(id);
  }, [clave]);
  return lista;
}
