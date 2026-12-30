// Un código de otro juego se busca en las páginas que faltan, una vez cada una.
import { publicado } from '../catalogo';
import { normalizarCodigo } from '../sala/codigo';
import { rutaDeSala, type IdJuego } from './enlace';

const APODO = 'jdm:apodo';
const JUEGOS: readonly IdJuego[] = ['zas', 'bichos', 'bingo', 'ocholocos', 'ludo', 'trivia'];

// Se leen al cargar: al entrar, la dirección pierde el `de`.
const parametros = new URLSearchParams(location.hash.slice(1));
const de = parametros.get('de');
const codigoDeLlegada = normalizarCodigo(parametros.get('sala') ?? '');

/** Undefined si ya no queda ninguna página por probar: entonces se avisa de la versión. */
export function saltoA(propio: IdJuego, codigo: string, apodo: string): (() => void) | undefined {
  // Lo ya visitado solo vale para el código con el que se llegó.
  const visitados = codigo === codigoDeLlegada ? JUEGOS.filter((j) => de?.split(',').includes(j)) : [];
  // A una página sin juego no se salta: la búsqueda moriría allí.
  const otro = JUEGOS.find((j) => j !== propio && publicado(j) && !visitados.includes(j));
  if (!otro) return undefined;
  return () => {
    try {
      if (apodo) sessionStorage.setItem(APODO, apodo);
    } catch {
      // Sin almacenamiento se vuelve a pedir.
    }
    location.replace(rutaDeSala(otro, codigo, [...visitados, propio]));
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
