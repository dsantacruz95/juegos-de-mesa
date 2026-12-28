/** Cada juego tiene su página, hermana de las demás. */
export type IdJuego = 'zas' | 'bichos' | 'bingo';

/** Relativa a la página de cualquier juego. `de` dice por cuáles se pasó ya, para no saltar de vuelta. */
export const rutaDeSala = (juego: IdJuego, codigo: string, de: readonly IdJuego[] = []): string =>
  `../${juego}/#sala=${codigo}${de.length ? `&de=${de.join()}` : ''}`;
