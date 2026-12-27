// Sesión contra los emuladores locales, solo para desarrollo y pruebas. El build no la incluye.
import { browserLocalPersistence, indexedDBLocalPersistence, type Auth } from 'firebase/auth';
import { aleatorioHex } from '../codigo';
import { abrirFirebase, cuentaDe, entrarDePrueba, type Acceso } from './sesion';

/** Entrar en el emulador es tomar una cuenta de prueba nueva: no hace falta Google ni el ID de cliente. */
export const entrarEnEmulador = (auth: Auth) => entrarDePrueba(auth, aleatorioHex(8), 'Prueba');

export async function accesoDeEmulador(): Promise<Acceso> {
  const acceso = await abrirFirebase({
    config: {
      apiKey: 'demo',
      projectId: 'demo-zas',
      appId: 'demo',
      databaseURL: 'http://127.0.0.1:9000?ns=demo-zas-default-rtdb',
    },
    persistencia: [indexedDBLocalPersistence, browserLocalPersistence],
    emulador: { host: '127.0.0.1', database: 9000, auth: 9099 },
  });
  // PROVISIONAL, hasta que exista la pantalla de entrada: en el emulador se entra solo. Cada navegador
  // conserva su cuenta, así que sus pestañas comparten asiento.
  if (!cuentaDe(acceso.auth.currentUser)) await entrarEnEmulador(acceso.auth);
  return acceso;
}
