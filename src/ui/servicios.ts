// Las piezas de red que usan las pantallas: una sola sesión para salas y lobby.
import { getAuth } from 'firebase/auth';
import { goOffline, goOnline } from 'firebase/database';
import { crearMetricasFirebase } from '../metricas/firebase';
import { crearDirectorioFirebase } from '../sala/directorio/firebase';
import { borrarCuenta, sesionDelSitio } from '../sala/firebase/sitio';
import { crearTransporteFirebase } from '../sala/transporte/firebase';

export const transporte = crearTransporteFirebase(sesionDelSitio);
export const directorio = crearDirectorioFirebase(sesionDelSitio);
export const metricas = crearMetricasFirebase(sesionDelSitio);

// Sin sesión no hay conexión que soltar ni que recuperar.
export const soltarConexion = () => void sesionDelSitio().then(({ db }) => goOffline(db), () => {});
export const recuperarConexion = () => void sesionDelSitio().then(({ db }) => goOnline(db), () => {});

/** Google solo deja borrar a quien entró hace poco (cinco minutos); este es el margen. */
const RECIENTE_MS = 4 * 60_000;

/**
 * Borra la cuenta del juego y, antes, la sala que hubiera quedado guardada. Si Google va a pedir entrar de
 * nuevo, rechaza con `entrar_de_nuevo` sin tocar la sala.
 */
export async function borrarMiCuenta(): Promise<void> {
  const { db } = await sesionDelSitio();
  // Recién renovado, las dos horas son del servidor: el reloj del equipo no cuenta.
  const token = await getAuth(db.app).currentUser?.getIdTokenResult(true);
  if (token && Date.parse(token.issuedAtTime) - Date.parse(token.authTime) > RECIENTE_MS) throw 'entrar_de_nuevo';
  const sala = await transporte.guardada();
  if (sala) await transporte.descartar(sala.codigo);
  await borrarCuenta();
}
