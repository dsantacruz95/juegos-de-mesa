import { UBICACIONES, ubicacionDetectada, type Ubicacion } from '../../../sala/ubicacion';

const CLAVE = 'jdm:ubicacion';

export function leerUbicacion(): Ubicacion {
  try {
    const guardada = localStorage.getItem(CLAVE) as Ubicacion;
    if (UBICACIONES.includes(guardada)) return guardada;
  } catch {
    // Almacenamiento bloqueado: vale la detectada.
  }
  return ubicacionDetectada();
}

export function guardarUbicacion(ubicacion: Ubicacion): void {
  try {
    localStorage.setItem(CLAVE, ubicacion);
  } catch {
    // Se pierde al recargar, nada más.
  }
}
