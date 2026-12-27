// Las piezas de red que usan las pantallas: una sola sesión para salas y lobby.
import { goOffline, goOnline } from 'firebase/database';
import { crearDirectorioFirebase } from '../sala/directorio/firebase';
import { borrarCuenta, sesionDelSitio } from '../sala/firebase/sitio';
import { crearTransporteFirebase } from '../sala/transporte/firebase';

export const transporte = crearTransporteFirebase(sesionDelSitio);
export const directorio = crearDirectorioFirebase(sesionDelSitio);

// Sin sesión no hay conexión que soltar ni que recuperar.
export const soltarConexion = () => void sesionDelSitio().then(({ db }) => goOffline(db), () => {});
export const recuperarConexion = () => void sesionDelSitio().then(({ db }) => goOnline(db), () => {});

/** Borra la cuenta del juego y, antes, la sala que hubiera quedado guardada. */
export async function borrarMiCuenta(): Promise<void> {
  const sala = await transporte.guardada();
  if (sala) await transporte.descartar(sala.codigo);
  await borrarCuenta();
}
