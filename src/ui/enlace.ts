/** Cada juego tiene su página, hermana de las demás. */
export type IdJuego = 'zas' | 'bichos' | 'bingo' | 'ocholocos' | 'ludo' | 'trivia';

/** La carpeta de cada uno: no siempre se llama como su id. */
const PAGINA: Record<IdJuego, string> = { zas: 'zas', bichos: 'bichos', bingo: 'bingo', ocholocos: 'ocho-locos', ludo: 'ludo', trivia: 'trivia' };

/** Relativa a la página de cualquier juego. `de` dice por cuáles se pasó ya, para no saltar de vuelta. */
export const rutaDeSala = (juego: IdJuego, codigo: string, de: readonly IdJuego[] = []): string =>
  `../${PAGINA[juego]}/#sala=${codigo}${de.length ? `&de=${de.join()}` : ''}`;
