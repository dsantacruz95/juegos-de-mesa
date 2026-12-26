// Sesión del sitio publicado. Las pruebas no deben importar este archivo.
import { browserLocalPersistence, indexedDBLocalPersistence } from 'firebase/auth';
import { CONFIG_FIREBASE } from './configuracion';
import { iniciarSesion, type Sesion } from './sesion';

let actual: Promise<Sesion> | null = null;

/** Una sola sesión para transporte y directorio; si falla, el siguiente intento empieza de nuevo. */
export function sesionDeProduccion(): Promise<Sesion> {
  actual ??= iniciarSesion({
    config: CONFIG_FIREBASE,
    persistencia: [indexedDBLocalPersistence, browserLocalPersistence],
  }).catch((error: unknown) => {
    actual = null;
    throw error;
  });
  return actual;
}
