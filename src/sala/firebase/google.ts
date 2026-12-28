// Entrar con Google en el sitio real. Las pruebas no deben importar este archivo.
// Se pide directo a Google, solo nombre y foto: la ventana normal de Firebase (`signInWithPopup`) recibiría
// además el correo.
import { GoogleAuthProvider, signInWithCredential, type Auth } from 'firebase/auth';
import { CLIENTE_GOOGLE } from './configuracion';

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient(opciones: {
        client_id: string;
        scope: string;
        include_granted_scopes: boolean;
        callback: (respuesta: { access_token?: string }) => void;
        error_callback: (error?: { type?: string }) => void;
      }): { requestAccessToken(): void };
    };
  };
}

const google = () => (globalThis as { google?: GoogleIdentity }).google;
let guion: Promise<void> | null = null;

/** Carga el script de Google antes del clic: después, el navegador bloquearía la ventana emergente. */
export function prepararGoogle(): Promise<void> {
  if (google()) return Promise.resolve();
  guion ??= new Promise<void>((listo, fallo) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => listo();
    script.onerror = () => {
      guion = null;
      script.remove();
      fallo('entrada_fallida');
    };
    document.head.append(script);
  });
  return guion;
}

/** Rechaza con `ventana_bloqueada`, o con `entrada_fallida` si se cerró o falta preparar. */
export async function entrarEnGoogle(auth: Auth): Promise<void> {
  try {
    const oauth = google()?.accounts.oauth2;
    if (!oauth) throw new Error('Falta preparar la entrada');
    const token = await new Promise<string>((listo, fallo) => {
      oauth
        .initTokenClient({
          client_id: CLIENTE_GOOGLE,
          scope: 'openid profile',
          include_granted_scopes: false,
          callback: (r) => (r.access_token ? listo(r.access_token) : fallo(new Error('Sin permiso'))),
          error_callback: (e) => fallo(e?.type === 'popup_failed_to_open' ? 'ventana_bloqueada' : new Error('Ventana cerrada')),
        })
        .requestAccessToken();
    });
    await signInWithCredential(auth, GoogleAuthProvider.credential(null, token));
  } catch (fallo) {
    throw fallo === 'ventana_bloqueada' ? fallo : 'entrada_fallida';
  }
}
