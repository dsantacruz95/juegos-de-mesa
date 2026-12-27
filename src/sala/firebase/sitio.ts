// La cuenta y la sesión que usan las páginas. En desarrollo van al emulador, salvo con `--mode real`;
// en el build `DEV` es falso y el emulador desaparece del paquete.
import { onAuthStateChanged, type Auth } from 'firebase/auth';
import { borrarCuentaDe, cerrarSesionDe, cuentaDe, sesionDe, type Acceso, type Cuenta, type Sesion } from './sesion';

export type { Cuenta };

interface Sitio extends Acceso {
  entrar: (auth: Auth) => Promise<void>;
  preparar: () => Promise<void>;
}

let actual: Promise<Sitio> | null = null;
let listo: Sitio | null = null;

/** Un solo acceso para cuenta, transporte y directorio; si falla, el siguiente intento empieza de nuevo. */
function sitio(): Promise<Sitio> {
  actual ??= (
    import.meta.env.DEV && import.meta.env.MODE !== 'real'
      ? import('./emulador').then(async (m) => ({
          ...(await m.accesoDeEmulador()),
          entrar: m.entrarEnEmulador,
          preparar: async () => {},
        }))
      : import('./produccion').then(async (m) => ({
          ...(await m.accesoDeProduccion()),
          entrar: m.entrarEnGoogle,
          preparar: m.prepararGoogle,
        }))
  ).then(
    (s) => (listo = s),
    (error: unknown) => {
      actual = null;
      throw error;
    },
  );
  return actual;
}

/** Rechaza con `sin_cuenta` si no se ha entrado. */
export const sesionDelSitio = (): Promise<Sesion> => sitio().then(sesionDe);

/**
 * La pantalla con el botón de Google lo llama al mostrarse y habilita el botón al terminar: así el clic abre
 * la ventana sin esperas. Rechaza si el script de Google no carga.
 */
export const prepararEntrada = (): Promise<void> => sitio().then((s) => s.preparar());

/** Desde un clic, después de `prepararEntrada()`. Rechaza con `entrada_fallida`. */
export function entrarConGoogle(): Promise<void> {
  // Con todo listo se llama sin esperar nada: el navegador solo abre ventanas dentro del clic.
  return listo ? listo.entrar(listo.auth) : sitio().then((s) => s.entrar(s.auth));
}

/** Avisa de quién está dentro, o null. Devuelve cómo dejar de observar. */
export function observarCuenta(f: (cuenta: Cuenta | null) => void): () => void {
  let dejar: (() => void) | null = null;
  let detenido = false;
  sitio().then(
    ({ auth }) => {
      if (!detenido) dejar = onAuthStateChanged(auth, (u) => f(cuentaDe(u)));
    },
    () => f(null),
  );
  return () => {
    detenido = true;
    dejar?.();
  };
}

export const cerrarSesion = (): Promise<void> => sitio().then(({ auth }) => cerrarSesionDe(auth));
/** Rechaza con `entrar_de_nuevo` si Google pide confirmar quién es. */
export const borrarCuenta = (): Promise<void> => sitio().then(({ auth }) => borrarCuentaDe(auth));
