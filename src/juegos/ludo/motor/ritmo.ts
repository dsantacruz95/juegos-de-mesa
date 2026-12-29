// Lo que dura cada suceso en pantalla. Lo usan quien dirige (para saber desde cuándo corre el tiempo) y
// todas las pantallas (para animar): por eso vive en el motor. Cambiar un número cambia el protocolo.
import { BASE, META } from './constantes';
import type { DatosSuceso } from './tipos';

export const DADO_MS = 1_250;
/** El dado quieto, para leer el número. */
export const LEE_MS = 400;
/** Explicar por qué no se juega. */
export const NADA_MS = 900;
export const PASO_MS = 180;
export const SALE_MS = 520;
/** El vuelo de la ficha comida a su base. */
export const VUELVE_MS = 950;
export const META_MS = 800;
export const RESPIRO_MS = 150;
export const EMPIEZA_MS = 1_600;

export function duraDe(s: DatosSuceso): number {
  switch (s.tipo) {
    case 'empieza':
      return EMPIEZA_MS;
    case 'dado':
      return DADO_MS + LEE_MS + (s.nada ? NADA_MS : 0);
    case 'mueve':
      return caminaMs(s) + (s.come.length ? VUELVE_MS : 0) + (s.a === META ? META_MS : 0) + RESPIRO_MS;
    default:
      return 0;
  }
}

/** Solo el camino, sin lo que pasa al llegar. */
export const caminaMs = ({ de, a }: { de: number; a: number }) => (de === BASE ? SALE_MS : (a - de) * PASO_MS);
