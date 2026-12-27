import { initializeApp, type FirebaseOptions } from 'firebase/app';
import {
  connectAuthEmulator,
  deleteUser,
  GoogleAuthProvider,
  initializeAuth,
  signInWithCredential,
  signOut,
  type Auth,
  type Persistence,
  type User,
} from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, onValue, ref, type Database } from 'firebase/database';

export interface Sesion {
  db: Database;
  uid: string;
}

export interface Acceso {
  db: Database;
  auth: Auth;
}

/** Lo que las pantallas saben de quien entró: nada de correo. */
export interface Cuenta {
  uid: string;
  nombre: string;
  foto: string | null;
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
export async function abrirFirebase({ config, persistencia, emulador, nombre }: OpcionesSesion): Promise<Acceso> {
  if (emulador && !config.projectId?.startsWith('demo-')) throw new Error('El emulador exige un proyecto demo-');
  const app = initializeApp(config, nombre);
  const auth = initializeAuth(app, { persistence: persistencia });
  const db = getDatabase(app);
  if (emulador) {
    connectAuthEmulator(auth, `http://${emulador.host}:${emulador.auth}`, { disableWarnings: true });
    connectDatabaseEmulator(db, emulador.host, emulador.database);
  }
  await auth.authStateReady();
  // Las sesiones anónimas de antes cuentan como no haber entrado.
  if (auth.currentUser?.isAnonymous) await signOut(auth);
  return { db, auth };
}

const conGoogle = (usuario: User | null) =>
  usuario?.providerData.some((p) => p.providerId === GoogleAuthProvider.PROVIDER_ID) ? usuario : null;

export const cuentaDe = (usuario: User | null): Cuenta | null => {
  const actual = conGoogle(usuario);
  return actual && { uid: actual.uid, nombre: actual.displayName ?? '', foto: actual.photoURL };
};

/** La sesión de quien entró con Google; sin ella no hay salas ni lobby. */
export function sesionDe({ db, auth }: Acceso): Sesion {
  const cuenta = cuentaDe(auth.currentUser);
  if (!cuenta) throw 'sin_cuenta';
  return { db, uid: cuenta.uid };
}

export const cerrarSesionDe = (auth: Auth) => signOut(auth);

/** Rechaza con `entrar_de_nuevo` si Google pide confirmar quién es antes de borrar. */
export async function borrarCuentaDe(auth: Auth): Promise<void> {
  if (!auth.currentUser) return;
  await deleteUser(auth.currentUser).catch((error: { code?: string }) => {
    throw error.code === 'auth/requires-recent-login' ? 'entrar_de_nuevo' : error;
  });
}

/** Una cuenta de Google simulada, sin correo. Solo la admite el emulador. */
export async function entrarDePrueba(auth: Auth, id: string, nombre = id): Promise<void> {
  const datos = { sub: id, name: nombre, picture: `https://lh3.googleusercontent.com/a/${id}` };
  await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify(datos)));
}

/** Sesión ya iniciada con una cuenta de prueba, para las pruebas contra el emulador. */
export async function iniciarSesion(opciones: OpcionesSesion & { cuenta: string }): Promise<Sesion> {
  if (!opciones.emulador) throw new Error('Solo con el emulador');
  const acceso = await abrirFirebase(opciones);
  await entrarDePrueba(acceso.auth, opciones.cuenta);
  return sesionDe(acceso);
}

/** Diferencia estimada entre la hora del servidor y la local. Hay que soltarla al terminar. */
export function desfaseDelServidor(db: Database): { leer: () => number; soltar: () => void } {
  let desfase = 0;
  const soltar = onValue(ref(db, '.info/serverTimeOffset'), (s) => (desfase = s.val() ?? 0));
  return { leer: () => desfase, soltar };
}
