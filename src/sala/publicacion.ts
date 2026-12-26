// Mantiene el anuncio del lobby al día con la sala del anfitrión.
import type { Anfitrion } from './anfitrion';
import type { AnuncioSala, Directorio, Publicacion } from './directorio/tipos';
import type { EstadoPublico } from './mensajes';

/** Null si la sala no debe verse: oculta por elección o con la entrada cerrada. */
export function anuncioDe(estado: EstadoPublico): AnuncioSala | null {
  if (!estado.enLobby || !estado.entradaAbierta) return null;
  const { codigo, titulo, ubicacion, conClave, partida } = estado;
  return {
    codigo,
    titulo,
    ubicacion,
    jugadores: estado.jugadores.length,
    fase: partida && partida.fase !== 'finPartida' ? 'jugando' : 'esperando',
    conClave,
  };
}

/** Devuelve cómo dejar de anunciar. */
export function anunciar(anfitrion: Pick<Anfitrion, 'observar'>, directorio: Directorio): () => void {
  let publicacion: Publicacion | null = null;
  const retirar = () => {
    publicacion?.retirar();
    publicacion = null;
  };
  const dejar = anfitrion.observar(({ estado, terminada }) => {
    const anuncio = terminada ? null : anuncioDe(estado);
    if (!anuncio) return retirar();
    if (publicacion) publicacion.actualizar(anuncio);
    else publicacion = directorio.publicar(anuncio);
  });
  return () => {
    dejar();
    retirar();
  };
}
