import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, signInAnonymously, type Persistence } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, onValue, ref, type Database } from 'firebase/database';

export interface Sesion {
  db: Database;
  uid: string;
}

export interface OpcionesSesion {
  config: FirebaseOptions;
  persistencia: Persistence | Persistence[];
  /** Solo pruebas. Exige un proyecto `demo-`, que no tiene recursos reales. */
  emulador?: { host: string; database: number; auth: number };
  /** Nombre de la app de Firebase, para tener varias sesiones a la vez. */
  nombre?: string;
}

/** Sin `popupRedirectResolver` no se carga el iframe de inicio de sesión de Google. */
export async function iniciarSesion({ config, persistencia, emulador, nombre }: OpcionesSesion): Promise<Sesion> {
  if (emulador && !config.projectId?.startsWith('demo-')) throw new Error('El emulador exige un proyecto demo-');
  const app = initializeApp(config, nombre);
  const auth = initializeAuth(app, { persistence: persistencia });
  const db = getDatabase(app);
  if (emulador) {
    connectAuthEmulator(auth, `http://${emulador.host}:${emulador.auth}`, { disableWarnings: true });
    connectDatabaseEmulator(db, emulador.host, emulador.database);
  }
  await auth.authStateReady();
  const usuario = auth.currentUser ?? (await signInAnonymously(auth)).user;
  return { db, uid: usuario.uid };
}

/** Diferencia estimada entre la hora del servidor y la local. Hay que soltarla al terminar. */
export function desfaseDelServidor(db: Database): { leer: () => number; soltar: () => void } {
  let desfase = 0;
  const soltar = onValue(ref(db, '.info/serverTimeOffset'), (s) => (desfase = s.val() ?? 0));
  return { leer: () => desfase, soltar };
}
