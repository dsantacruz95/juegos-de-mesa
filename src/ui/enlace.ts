/** Cada juego tiene su página, hermana de las demás. */
export type IdJuego = 'zas' | 'bichos';

/** Relativa a la página de cualquier juego. `de` dice desde cuál se saltó, para no saltar de vuelta. */
export const rutaDeSala = (juego: IdJuego, codigo: string, de?: IdJuego): string =>
  `../${juego}/#sala=${codigo}${de ? `&de=${de}` : ''}`;
