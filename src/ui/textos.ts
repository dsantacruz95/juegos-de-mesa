// Mensajes de sala comunes a los juegos: breves, amables y con qué hacer.
import type { JugadorDeSala } from '../sala/nucleo/juego';
import type { MotivoFin, MotivoRechazo } from '../sala/nucleo/mensajes';
import type { FalloConexion } from '../sala/transporte/tipos';

export const FALLOS: Record<FalloConexion, string> = {
  sala_inexistente: 'No encontramos esa sala: ya se cerró o el código no es correcto.',
  codigo_ocupado: 'No pudimos reservar un código. Inténtalo otra vez.',
  sin_cuenta: 'Entra con tu cuenta de Google para jugar en salas.',
  senalizacion_caida:
    'No hay conexión con el servicio de salas. Revisa tu internet o prueba con otra red, por ejemplo los datos del celular.',
  sin_conexion: 'No logramos conectarte con la sala. Prueba con otra red, por ejemplo los datos del celular.',
  vetado: 'No puedes entrar a esta sala.',
};

export const rechazos = (cupo: number): Record<MotivoRechazo, string> => ({
  version: 'Hay una versión nueva del juego. Recarga la página y vuelve a entrar.',
  clave_requerida: 'Esta sala pide una clave.',
  clave_incorrecta: 'Esa clave no es. Revísala e inténtalo de nuevo.',
  clave_bloqueada: 'Demasiados intentos con la clave.',
  entrada_cerrada: 'Quien creó la sala cerró la entrada.',
  sala_llena: `La sala está llena (${cupo} de ${cupo}).`,
  apodo_invalido: 'Ese apodo no sirve: usa de 1 a 16 caracteres.',
  apodo_usado: 'Ese apodo ya está en la sala. Elige otro.',
  muchos_asientos: 'Con esta cuenta ya diriges la sala desde otro equipo o pestaña.',
  sin_lugar_para_mirar: 'Ya no hay lugar para mirar esta sala.',
});

export const FINES: Record<MotivoFin | 'sin_respuesta', string> = {
  anfitrion_salio: 'La sala terminó: quien la creó salió.',
  abierto_en_otra_pestana: 'Seguiste en otro equipo o pestaña con esta cuenta.',
  expulsado: 'Quien creó la sala te sacó de ella.',
  sin_respuesta: 'No pudimos volver a conectar con la sala. Revisa tu internet e inténtalo de nuevo.',
};

export const apodoDe = (jugadores: readonly JugadorDeSala[], id: string | null | undefined) =>
  jugadores.find((j) => j.id === id)?.apodo ?? 'Alguien';

/** Una hora del reloj de este equipo. */
export const hora = (fecha: number) =>
  // Sin el punto de «p. m.»: la frase que la usa pone el suyo.
  new Date(fecha).toLocaleTimeString('es-PE', { hour: 'numeric', minute: '2-digit' }).replace(/\.$/, '');
