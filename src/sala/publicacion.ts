// Mantiene el anuncio del lobby al día con la sala del anfitrión.
import type { AnuncioSala, Directorio, Publicacion } from './directorio/tipos';
import type { VistaDeSala } from './nucleo/anfitrion';
import type { DatosDeSala } from './nucleo/juego';

/** Lo que se anuncia de la sala, sea cual sea su juego. */
type SalaAnunciable = DatosDeSala & {
  jugadores: readonly { conectado: boolean }[];
  partida: { fase: string } | null;
  mazoCon?: { expansion: boolean };
};

/** Null si la sala no debe verse: oculta por elección o con la entrada cerrada. */
export function anuncioDe(estado: SalaAnunciable, juego?: AnuncioSala['juego']): AnuncioSala | null {
  if (!estado.enLobby || !estado.entradaAbierta) return null;
  const { codigo, titulo, ubicacion, conClave, partida } = estado;
  const jugando = !!partida && partida.fase !== 'finPartida';
  return {
    codigo,
    titulo,
    ubicacion,
    // Fuera de una partida, el asiento de quien se fue se cede a quien llegue: no llena la sala.
    jugadores: estado.jugadores.filter((j) => jugando || j.conectado).length,
    fase: jugando ? 'jugando' : 'esperando',
    conClave,
    ...(juego && { juego }),
    ...(estado.mazoCon?.expansion && { expansion: true as const }),
  };
}

/** Devuelve cómo dejar de anunciar. */
export function anunciar(
  anfitrion: { observar(f: (vista: VistaDeSala<SalaAnunciable>) => void): () => unknown },
  directorio: Directorio,
  juego?: AnuncioSala['juego'],
): () => void {
  let publicacion: Publicacion | null = null;
  const retirar = () => {
    publicacion?.retirar();
    publicacion = null;
  };
  const dejar = anfitrion.observar(({ estado, terminada }) => {
    // Relevada, el anuncio es de quien dirige ahora: se suelta sin borrarlo.
    if (terminada === 'relevada') {
      publicacion?.abandonar();
      publicacion = null;
      return;
    }
    const anuncio = terminada ? null : anuncioDe(estado, juego);
    if (!anuncio) return retirar();
    if (publicacion) publicacion.actualizar(anuncio);
    else publicacion = directorio.publicar(anuncio);
  });
  return () => {
    dejar();
    retirar();
  };
}
