// La base del panel, inventada. Reemplaza a `src/panel/servicios.ts`.
// datos=vacio: nada todavía · datos=nunca: no responde · datos=negado: otra cuenta · datos=nuevo: hay un juego que no está en el catálogo
// red=no: no hay conexión desde el principio · historial=lento: tarda en llegar el de 90 días · conexiones=70: cuántas hay en uso
import type { Lector } from '../../../src/panel/lector';
import { inventar, VIVAS } from '../datos';

const q = new URLSearchParams(location.search);
const caso = q.get('datos');
const partidas = caso === 'vacio' ? [] : inventar(90, Date.now()).map((p) => (caso === 'nuevo' && p.j === 'zas' ? { ...p, j: 'adivina' } : p));
const uso = q.get('conexiones');
const vivas = caso === 'vacio' ? [] : uso ? [{ ...VIVAS[0]!, c: Number(uso) - 1 }] : caso === 'nuevo' ? [...VIVAS, { ...VIVAS[5]!, j: 'adivina' }] : VIVAS;

const dar = (f: () => void, ms = 20) => {
  if (caso === 'nunca') return () => {};
  const id = setTimeout(f, ms);
  return () => clearTimeout(id);
};
export const lector: Lector = {
  ahora: (f, alNegar) => dar(() => (caso === 'negado' ? alNegar() : f(vivas))),
  partidas: (desde, f, alNegar) =>
    dar(() => (caso === 'negado' ? alNegar() : f(partidas.filter((p) => p.i >= desde))), q.get('historial') === 'lento' && Date.now() - desde > 40 * 86_400_000 ? 1_500 : 20),
  conexion: (f) => {
    // Las pruebas cortan y devuelven la conexión desde fuera.
    Object.assign(window, { conexion: f });
    f(q.get('red') !== 'no');
    return () => {};
  },
};
