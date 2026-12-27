// Qué se puede jugar. Solo mira datos públicos: la usan el motor y la pantalla.
import { cartaDe, type CartaId, type Color } from './cartas';
import type { Pila, PuestoPublico } from './tipos';

export type Opciones =
  /** Órgano y guante: no hay nada que elegir. */
  | { tipo: 'directa' }
  | { tipo: 'organo'; organos: CartaId[] }
  /** Cada pareja sale una vez; vale en cualquier orden. */
  | { tipo: 'pareja'; parejas: [CartaId, CartaId][] }
  | { tipo: 'jugador'; jugadores: string[] }
  | { tipo: 'reparto'; destinos: Map<CartaId, CartaId[]>; maximo: number; propuesto: Map<CartaId, CartaId> }
  | { tipo: 'ninguna' };

export function colorDe(id: CartaId): Color {
  const carta = cartaDe(id);
  if (carta.tipo === 'tratamiento') throw new Error(`La carta ${id} no tiene color`);
  return carta.color;
}

export const compatibles = (a: Color, b: Color): boolean => a === b || a === 'multi' || b === 'multi';

export const infectada = (pila: Pila): boolean => pila[1] !== undefined && cartaDe(pila[1]).tipo === 'bicho';
export const inmunizada = (pila: Pila): boolean => pila.length === 3;
export const sanos = (cuerpo: readonly Pila[]): number => cuerpo.filter((pila) => !infectada(pila)).length;

/** Si un bicho o una medicina entran en la pila. Al anular manda la carta de encima; si no, el órgano. */
export function admite(pila: Pila, carta: CartaId): boolean {
  if (inmunizada(pila)) return false;
  const encima = pila[1];
  const anula = encima !== undefined && cartaDe(encima).tipo !== cartaDe(carta).tipo;
  return compatibles(colorDe(carta), colorDe(anula ? encima : pila[0]!));
}

export function jugadasValidas(puestos: readonly PuestoPublico[], yo: string, carta: CartaId): Opciones {
  const mio = puestos.find((p) => p.id === yo);
  if (!mio) return { tipo: 'ninguna' };
  const rivales = puestos.filter((p) => p !== mio);
  const datos = cartaDe(carta);

  switch (datos.tipo) {
    case 'organo':
      return repite(mio.cuerpo, datos.color) ? { tipo: 'ninguna' } : { tipo: 'directa' };
    case 'bicho':
      return sobreOrganos(rivales.flatMap((p) => p.cuerpo).filter((pila) => admite(pila, carta)));
    case 'medicina':
      return sobreOrganos(mio.cuerpo.filter((pila) => admite(pila, carta)));
  }
  switch (datos.cual) {
    case 'ladron':
      return sobreOrganos(
        rivales.flatMap((p) => p.cuerpo).filter((pila) => !inmunizada(pila) && !repite(mio.cuerpo, colorDe(pila[0]!))),
      );
    case 'trasplante': {
      const parejas = trasplantes(puestos);
      return parejas.length ? { tipo: 'pareja', parejas } : { tipo: 'ninguna' };
    }
    case 'error': {
      const jugadores = rivales.filter((p) => mio.cuerpo.length + p.cuerpo.length > 0).map((p) => p.id);
      return jugadores.length ? { tipo: 'jugador', jugadores } : { tipo: 'ninguna' };
    }
    case 'guante':
      return rivales.some((p) => p.cartas > 0) ? { tipo: 'directa' } : { tipo: 'ninguna' };
    case 'contagio': {
      const destinos = contagios(mio, rivales);
      const propuesto = maximo(destinos);
      return propuesto.size
        ? { tipo: 'reparto', destinos, maximo: propuesto.size, propuesto }
        : { tipo: 'ninguna' };
    }
  }
}

/**
 * Mayor reparto de bichos sin repetir órgano (caminos de aumento, Kuhn).
 * `previo` se toma como punto de partida y sus bichos siguen colocados.
 */
export function maximo(
  destinos: Map<CartaId, CartaId[]>,
  previo = new Map<CartaId, CartaId>(),
): Map<CartaId, CartaId> {
  const ocupado = new Map([...previo].map(([bicho, organo]) => [organo, bicho]));
  const buscar = (bicho: CartaId, vistos: Set<CartaId>): boolean => {
    for (const organo of destinos.get(bicho)!) {
      if (vistos.has(organo)) continue;
      vistos.add(organo);
      const otro = ocupado.get(organo);
      if (otro === undefined || buscar(otro, vistos)) {
        ocupado.set(organo, bicho);
        return true;
      }
    }
    return false;
  };
  for (const bicho of destinos.keys()) if (!previo.has(bicho)) buscar(bicho, new Set());
  return new Map([...ocupado].map(([organo, bicho]) => [bicho, organo]));
}

/** Fija `bicho` sobre `organo` y completa el resto a partir de `actual`. Null si así ya no se llega al máximo. */
export function recolocar(
  destinos: Map<CartaId, CartaId[]>,
  actual: Map<CartaId, CartaId>,
  bicho: CartaId,
  organo: CartaId,
): Map<CartaId, CartaId> | null {
  if (!destinos.get(bicho)?.includes(organo)) return null;
  const resto = new Map(
    [...destinos].filter(([b]) => b !== bicho).map(([b, organos]) => [b, organos.filter((o) => o !== organo)]),
  );
  const previo = new Map([...actual].filter(([b, o]) => resto.get(b)?.includes(o)));
  const nuevo = maximo(resto, previo).set(bicho, organo);
  return nuevo.size === maximo(destinos).size ? nuevo : null;
}

// --- Apoyo ---

const repite = (cuerpo: readonly Pila[], color: Color): boolean => cuerpo.some((pila) => colorDe(pila[0]!) === color);

const sobreOrganos = (pilas: Pila[]): Opciones =>
  pilas.length ? { tipo: 'organo', organos: pilas.map((pila) => pila[0]!) } : { tipo: 'ninguna' };

/** Lo que se ve de una pila: dos iguales no cambian nada al intercambiarlas. */
const aspecto = (pila: Pila): string =>
  pila
    .map((id) => {
      const carta = cartaDe(id);
      return carta.tipo === 'tratamiento' ? carta.cual : `${carta.tipo}-${carta.color}`;
    })
    .join();

function trasplantes(puestos: readonly PuestoPublico[]): [CartaId, CartaId][] {
  /** Si `cuerpo` puede soltar `sale` y recibir `entra` sin repetir color. */
  const cabe = (cuerpo: readonly Pila[], sale: Pila, entra: Pila) =>
    !repite(
      cuerpo.filter((pila) => pila !== sale),
      colorDe(entra[0]!),
    );
  const parejas: [CartaId, CartaId][] = [];
  puestos.forEach((uno, i) => {
    for (const otro of puestos.slice(i + 1)) {
      for (const a of uno.cuerpo) {
        for (const b of otro.cuerpo) {
          if (inmunizada(a) || inmunizada(b) || aspecto(a) === aspecto(b)) continue;
          if (cabe(uno.cuerpo, a, b) && cabe(otro.cuerpo, b, a)) parejas.push([a[0]!, b[0]!]);
        }
      }
    }
  });
  return parejas;
}

/** Por cada bicho propio que puede salir, los órganos ajenos libres que lo admiten. */
function contagios(mio: PuestoPublico, rivales: readonly PuestoPublico[]): Map<CartaId, CartaId[]> {
  const libres = rivales.flatMap((p) => p.cuerpo).filter((pila) => pila.length === 1);
  return new Map(
    mio.cuerpo
      .filter(infectada)
      .map((pila): [CartaId, CartaId[]] => {
        const bicho = pila[1]!;
        return [bicho, libres.filter((libre) => admite(libre, bicho)).map((libre) => libre[0]!)];
      })
      .filter(([, organos]) => organos.length > 0),
  );
}
