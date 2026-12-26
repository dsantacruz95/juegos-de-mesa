// Mensajes para cada motivo: breves, amables y con qué hacer.
import type { MotivoLocal, MotivoNegado, Suceso, Jugador } from '../motor';
import type { MotivoFin, MotivoRechazo } from '../../../sala/mensajes';
import type { FalloConexion } from '../../../sala/transporte/tipos';

export const FALLOS: Record<FalloConexion, string> = {
  sala_inexistente: 'No encontramos esa sala: ya se cerró o el código no es correcto.',
  codigo_ocupado: 'No pudimos reservar un código. Inténtalo otra vez.',
  senalizacion_caida:
    'No hay conexión con el servicio de salas. Revisa tu internet o prueba con otra red, por ejemplo los datos del celular.',
  sin_conexion: 'No logramos conectarte con la sala. Prueba con otra red, por ejemplo los datos del celular.',
  vetado: 'No puedes entrar a esta sala.',
};

export const RECHAZOS: Record<MotivoRechazo, string> = {
  version: 'Hay una versión nueva del juego. Recarga la página y vuelve a entrar.',
  clave_requerida: 'Esta sala pide una clave.',
  clave_incorrecta: 'Esa clave no es. Revísala e inténtalo de nuevo.',
  clave_bloqueada: 'Demasiados intentos con la clave.',
  entrada_cerrada: 'Quien creó la sala cerró la entrada.',
  sala_llena: 'La sala está llena (8 de 8).',
  apodo_invalido: 'Ese apodo no sirve: usa de 1 a 16 caracteres.',
  apodo_usado: 'Ese apodo ya está en la sala. Elige otro.',
  muchos_asientos: 'Este navegador ya tiene 4 jugadores en la sala: usa otro celular o computadora.',
};

export const FINES: Record<MotivoFin | 'sin_respuesta', string> = {
  anfitrion_salio: 'La sala terminó: quien la creó salió.',
  abierto_en_otra_pestana: 'Seguiste en otra pestaña con este mismo asiento.',
  expulsado: 'Quien creó la sala te sacó de ella.',
  sin_respuesta: 'No pudimos volver a conectar con la sala. Revisa tu internet e inténtalo de nuevo.',
};

export const NEGADOS: Record<MotivoNegado | MotivoLocal, string> = {
  no_es_tu_turno: 'Todavía no es tu turno.',
  vacia: 'Escribe una palabra.',
  muy_larga: 'Es muy larga: máximo 40 caracteres.',
  letra_usada: 'Esa letra ya está usada. Prueba con otra.',
  letra_fuera: 'Esa letra no está en el disco.',
  ya_rechazada: 'Esa palabra ya fue rechazada. Prueba otra.',
  en_pausa: 'La partida está en pausa. Tu palabra sigue ahí.',
  ventana_cerrada: 'Ya se cerró el tiempo para eso.',
  voto_en_curso: 'Ya hay una votación abierta.',
  ya_votaste: 'Ya votaste.',
  observador: 'Juegas desde la siguiente ronda.',
  sala_llena: 'La sala está llena.',
  faltan_jugadores: 'Faltan jugadores para empezar.',
  en_curso: 'Ya hay una partida en curso.',
  no_existe: 'Eso ya no está disponible.',
};

export const apodoDe = (jugadores: readonly Jugador[], id: string | null | undefined) =>
  jugadores.find((j) => j.id === id)?.apodo ?? 'Alguien';

export function contarSuceso(suceso: Suceso, jugadores: readonly Jugador[], palabraDe: (id: number) => string): string | null {
  const quien = (id: string | null) => apodoDe(jugadores, id);
  switch (suceso.tipo) {
    case 'letra_apagada':
    case 'letra_devuelta':
      return null;
    case 'eliminado': {
      const porque = { tiempo: 'se acabó su tiempo', rechazos: 'tres palabras rechazadas', expulsado: 'salió de la sala' };
      return `${quien(suceso.jugadorId)} queda fuera de la ronda: ${porque[suceso.motivo]}.`;
    }
    case 'impugnacion':
      return `${quien(suceso.porId)} impugna «${palabraDe(suceso.jugadaId)}». ¡A votar!`;
    case 'voto': {
      const resultado = suceso.vale ? 'vale' : 'no vale: su letra vuelve';
      const votos = suceso.votos.map((v) => `${quien(v.jugadorId)} ${v.vale ? 'sí' : 'no'}`).join(', ');
      return `«${palabraDe(suceso.jugadaId)}» ${resultado}. ${votos ? `Votos: ${votos}.` : 'Nadie votó.'}`;
    }
    case 'recarga':
      return 'Disco completo otra vez y categoría nueva.';
    case 'gana_ronda':
      return suceso.jugadorId ? `${quien(suceso.jugadorId)} gana la ronda.` : 'Ronda sin ganador.';
    case 'gana_partida':
      return `¡${quien(suceso.jugadorId)} gana la partida!`;
    case 'partida_detenida':
      return 'La partida se detuvo: faltaban jugadores.';
  }
}
