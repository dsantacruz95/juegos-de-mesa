// Un código del otro juego lleva a su página, una sola vez.
import { normalizarCodigo } from '../sala/codigo';
import { rutaDeSala, type IdJuego } from './enlace';

const APODO = 'jdm:apodo';

// Se leen al cargar: al entrar, la dirección pierde el `de`.
const parametros = new URLSearchParams(location.hash.slice(1));
const de = parametros.get('de');
const codigoDeLlegada = normalizarCodigo(parametros.get('sala') ?? '');

/** Undefined si de ahí se vino: entonces no hay salto y se avisa de la versión. */
export function saltoA(propio: IdJuego, codigo: string, apodo: string): (() => void) | undefined {
  const otro: IdJuego = propio === 'zas' ? 'bichos' : 'zas';
  if (de === otro && codigo === codigoDeLlegada) return undefined;
  return () => {
    try {
      if (apodo) sessionStorage.setItem(APODO, apodo);
    } catch {
      // Sin almacenamiento se vuelve a pedir.
    }
    location.replace(rutaDeSala(otro, codigo, propio));
  };
}

/** El apodo escrito en la otra página, para no pedirlo dos veces. */
export function apodoDelSalto(): string | null {
  if (!de) return null;
  try {
    const apodo = sessionStorage.getItem(APODO);
    sessionStorage.removeItem(APODO);
    return apodo;
  } catch {
    return null;
  }
}
