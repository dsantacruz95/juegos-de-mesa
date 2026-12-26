// Sesión contra los emuladores locales, solo para desarrollo y pruebas. El build no la incluye.
import { browserLocalPersistence, indexedDBLocalPersistence } from 'firebase/auth';
import { iniciarSesion, type Sesion } from './sesion';

export function sesionDeEmulador(): Promise<Sesion> {
  return iniciarSesion({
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
