// Sesión contra los emuladores locales, solo para desarrollo y pruebas. El build no la incluye.
import { browserLocalPersistence, indexedDBLocalPersistence, type Auth } from 'firebase/auth';
import { aleatorioHex } from '../codigo';
import { abrirFirebase, entrarDePrueba, type Acceso } from './sesion';

/** Las pruebas eligen aquí la cuenta, por ejemplo para ser la misma persona en dos equipos. */
function cuentaElegida(): { id?: string; nombre?: string } {
  try {
    return JSON.parse(localStorage.getItem('jdm:cuenta-de-prueba') ?? '{}');
  } catch {
    return {};
  }
}

/** Entrar en el emulador es tomar una cuenta de prueba: no hace falta Google ni el ID de cliente. */
export function entrarEnEmulador(auth: Auth) {
  const { id = aleatorioHex(8), nombre = 'Prueba' } = cuentaElegida();
  return entrarDePrueba(auth, id, nombre);
}

export async function accesoDeEmulador(): Promise<Acceso> {
  return abrirFirebase({
    config: {
      apiKey: 'demo',
      projectId: 'demo-zas',
      appId: 'demo',
      databaseURL: 'http://127.0.0.1:9000?ns=demo-zas-default-rtdb',
    },
    persistencia: [indexedDBLocalPersistence, browserLocalPersistence],
    emulador: { host: '127.0.0.1', database: 9000, auth: 9099 },
  });
}
