// La puerta de las salas: sin entrar con Google no se crea, no se entra, no se mira ni se ve el lobby.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { normalizarCodigo } from '../sala/codigo';
import { entrarConGoogle, observarCuenta, prepararEntrada, type Cuenta } from '../sala/firebase/sitio';
import { Cargando } from './Cargando';
import { Copiar } from './Copiar';
import { ContextoCuenta } from './cuenta';
import { Entrada } from './Entrada';
import estilos from './Entrada.module.css';
import { Volver } from './Marco';
import { soltarConexion } from './servicios';
import { conTransicion } from './transicion';

/** Lo deja el menú de la cuenta, para contarlo al volver a esta puerta. */
export const CUENTA_BORRADA = 'jdm:borrada';
/** Antes de cerrar la sesión, las demás pestañas sueltan su sala. */
export const CANAL_CUENTA = 'jdm:cuenta';
const PERDIDA = 'jdm:volver';

/** La cuenta ya no está: la página empieza de cero y la puerta lo cuenta. */
export function volverAEntrar(): void {
  try {
    sessionStorage.setItem(PERDIDA, '1');
  } catch {
    // Sin almacenamiento, sale la puerta de siempre.
  }
  location.reload();
}

/** Navegadores dentro de otras apps: Google no deja entrar desde ellos. */
const INTERNOS = /Instagram|FBAN|FBAV|FB_IAB|FBIOS|TikTok|musical_ly|BytedanceWebview|Snapchat|Twitter|MicroMessenger|LinkedInApp|\bLine\/|; wv\)/i;

const SIN_RED = 'No tienes internet. Conéctate e inténtalo otra vez.';
const INCOMPLETA = 'No se completó la entrada. Inténtalo otra vez.';
const BLOQUEADA = 'Tu navegador no dejó abrir la ventana de Google. Permite las ventanas emergentes e inténtalo otra vez.';
/** Un doble toque no abre dos ventanas. */
const REPETIDO_MS = 1_500;

interface Textos {
  /** Para qué se entra. */
  titulo?: string;
  /** Bajo el botón: qué se hace con la cuenta. */
  uso?: string;
}

export function ConCuenta({ salida, children, ...textos }: Textos & { salida?: ReactNode; children: ReactNode }) {
  const [cuenta, poner] = useState<Cuenta | null>();
  const [intento, reintentar] = useState(0);
  const dentro = useRef<string | null>(null);

  useEffect(() => {
    const canal = new BroadcastChannel(CANAL_CUENTA);
    canal.onmessage = () => soltarConexion();
    return () => canal.close();
  }, []);

  useEffect(
    () =>
      observarCuenta((nueva) => {
        // Al salir o cambiar de cuenta, aquí o en otra pestaña, se empieza de cero: nada queda conectado.
        if (dentro.current && dentro.current !== nueva?.uid) return nueva ? location.reload() : volverAEntrar();
        dentro.current = nueva?.uid ?? null;
        conTransicion(() => poner((actual) => (actual && actual.uid === nueva?.uid ? actual : nueva)));
      }),
    [intento],
  );

  if (cuenta) return <ContextoCuenta value={cuenta}>{children}</ContextoCuenta>;
  if (cuenta === undefined)
    return (
      <Cargando
        momento="cargando"
        estado="Un momento…"
        siTarda="Está tardando más de lo normal. Revisa tu internet; si sigue igual, recarga la página."
      />
    );
  return <Puerta {...textos} salida={salida} alPreparar={() => reintentar((n) => n + 1)} />;
}

function leerMarca(clave: string): boolean {
  try {
    return !!sessionStorage.getItem(clave);
  } catch {
    return false;
  }
}

function Puerta({
  titulo = 'Entra para jugar en salas',
  uso = 'Solo usamos tu nombre y tu foto, para que te reconozcan en la sala.',
  salida,
  alPreparar,
}: Textos & { salida?: ReactNode; alPreparar: () => void }) {
  const interno = INTERNOS.test(navigator.userAgent);
  const codigo = normalizarCodigo(new URLSearchParams(location.hash.slice(1)).get('sala') ?? '');
  const [paso, ponerPaso] = useState<'preparando' | 'lista' | 'abriendo' | 'sin_cargar'>('preparando');
  const [error, ponerError] = useState('');
  const [borrada] = useState(() => leerMarca(CUENTA_BORRADA));
  const [perdida] = useState(() => leerMarca(PERDIDA));
  const abierta = useRef(-REPETIDO_MS);

  // El script de Google se carga antes: el navegador solo abre la ventana dentro del mismo toque.
  const preparar = () => {
    ponerPaso('preparando');
    ponerError('');
    prepararEntrada().then(
      () => {
        ponerPaso('lista');
        alPreparar();
      },
      () => {
        ponerPaso('sin_cargar');
        ponerError(navigator.onLine ? 'No pudimos cargar la entrada de Google. Revisa tu internet e inténtalo otra vez.' : SIN_RED);
      },
    );
  };
  useEffect(() => {
    try {
      sessionStorage.removeItem(CUENTA_BORRADA);
      sessionStorage.removeItem(PERDIDA);
    } catch {
      // Se repetiría el aviso, nada más.
    }
    if (!interno) preparar();
  }, []);
  useEffect(() => {
    if (paso !== 'sin_cargar') return;
    window.addEventListener('online', preparar);
    return () => window.removeEventListener('online', preparar);
  }, [paso]);

  const entrar = () => {
    if (performance.now() - abierta.current < REPETIDO_MS) return;
    if (!navigator.onLine) return ponerError(SIN_RED);
    abierta.current = performance.now();
    ponerError('');
    ponerPaso('abriendo');
    entrarConGoogle().then(
      () => {},
      (fallo) => {
        abierta.current = -REPETIDO_MS;
        ponerPaso('lista');
        ponerError(!navigator.onLine ? SIN_RED : fallo === 'ventana_bloqueada' ? BLOQUEADA : INCOMPLETA);
      },
    );
  };

  return (
    <Entrada
      titulo={perdida && codigo ? 'Entra con tu cuenta para volver' : titulo}
      texto={
        codigo && (
          <p>
            Después de entrar vuelves a la sala {codigo}.
          </p>
        )
      }
      animo={paso === 'abriendo' ? 'busca' : paso === 'sin_cargar' ? 'triste' : 'normal'}
      objeto={paso === 'sin_cargar' ? 'cable' : undefined}
      salto={paso === 'abriendo'}
      volver={<Volver />}
    >
      {borrada && (
        <p className={estilos.aviso} role="status">
          Borramos tu cuenta del juego.
        </p>
      )}
      <div className={estilos.formulario}>
        {interno ? (
          <>
            <p>Aquí Google no te deja entrar. Abre este enlace en Chrome o Safari.</p>
            <div className="fila">
              <Copiar texto={location.href} etiqueta="Copiar enlace" />
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              className={`principal ${estilos.google}`}
              disabled={paso === 'preparando' || paso === 'sin_cargar'}
              onClick={entrar}
            >
              <LogoGoogle />
              Continuar con Google
            </button>
            <p>{uso}</p>
            <p className="suave" role="status">
              {paso === 'preparando' ? 'Preparando…' : paso === 'abriendo' ? 'Elige tu cuenta en la ventana de Google.' : ''}
            </p>
            {error && (
              <p className="alerta" role="alert">
                {error}
              </p>
            )}
            {paso === 'sin_cargar' && (
              <button type="button" onClick={preparar}>
                Volver a intentar
              </button>
            )}
          </>
        )}
      </div>
      {salida && <p className={estilos.otra}>{salida}</p>}
      <p className={estilos.privacidad}>
        {/* En otra pestaña: no se pierde la invitación que trae la dirección. */}
        <a href="../privacidad/" target="_blank" rel="noopener">
          Privacidad
        </a>
      </p>
    </Entrada>
  );
}

function LogoGoogle() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#ea4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.500 13.700 17.700 9.500 24 9.500z" />
      <path fill="#4285f4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.300 5.500-4.800 7.200l7.700 6C44.400 38 47 31.900 47 24.500z" />
      <path fill="#fbbc05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z" />
      <path fill="#34a853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}
