// Acceso del sitio publicado. Las pruebas no deben importar este archivo.
import { browserLocalPersistence, indexedDBLocalPersistence } from 'firebase/auth';
import { CONFIG_FIREBASE } from './configuracion';
import { abrirFirebase } from './sesion';

export { entrarEnGoogle, prepararGoogle } from './google';

export const accesoDeProduccion = () =>
  abrirFirebase({ config: CONFIG_FIREBASE, persistencia: [indexedDBLocalPersistence, browserLocalPersistence] });
