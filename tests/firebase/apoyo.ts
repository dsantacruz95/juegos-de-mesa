// Sesiones contra los emuladores. Aquí no se importa la configuración real.
import { deleteApp } from 'firebase/app';
import { inMemoryPersistence } from 'firebase/auth';
import { goOffline } from 'firebase/database';
import { abrirFirebase, iniciarSesion, type Acceso, type Sesion } from '../../src/sala/firebase/sesion';
import { enchufes, PUERTO_BASE } from './solo-local';

const NS = 'demo-zas-default-rtdb';
const BASE = `http://127.0.0.1:${PUERTO_BASE}`;
let nombres = 0;
const abiertas: Sesion[] = [];

/** Cada sesión es una cuenta nueva; con la misma `cuenta`, otro equipo de la misma persona. */
export async function nuevaSesion(cuenta = `cuenta-${Date.now()}-${++nombres}`): Promise<Sesion> {
  const sesion = await iniciarSesion({
    config: { apiKey: 'demo', projectId: 'demo-zas', appId: 'demo', databaseURL: `${BASE}?ns=${NS}` },
    persistencia: inMemoryPersistence,
    cuenta,
    emulador: { host: '127.0.0.1', database: PUERTO_BASE, auth: 9099 },
    nombre: `prueba-${Date.now()}-${++nombres}`,
  });
  abiertas.push(sesion);
  return sesion;
}

/** Firebase abierto sin haber entrado. */
export async function nuevoAcceso(): Promise<Acceso> {
  const acceso = await abrirFirebase({
    config: { apiKey: 'demo', projectId: 'demo-zas', appId: 'demo', databaseURL: `${BASE}?ns=${NS}` },
    persistencia: inMemoryPersistence,
    emulador: { host: '127.0.0.1', database: PUERTO_BASE, auth: 9099 },
    nombre: `acceso-${Date.now()}-${++nombres}`,
  });
  abiertas.push({ db: acceso.db, uid: '' });
  return acceso;
}

export async function cerrarSesiones(): Promise<void> {
  // Primero sin red, para que los enlaces se cierren antes de borrar la app.
  for (const sesion of abiertas) goOffline(sesion.db);
  await dormir(500);
  await Promise.all(abiertas.splice(0).map((s) => deleteApp(s.db.app)));
}

/** Acceso de dueño del emulador, para preparar y revisar datos sin reglas. */
export async function admin(ruta: string, metodo = 'GET', cuerpo?: unknown): Promise<any> {
  const respuesta = await fetch(`${BASE}/${ruta}.json?ns=${NS}`, {
    method: metodo,
    headers: { Authorization: 'Bearer owner' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  if (!respuesta.ok) throw new Error(`${metodo} ${ruta}: ${respuesta.status}`);
  return respuesta.json();
}

export const limpiar = () => admin('', 'DELETE');
export const dormir = (ms: number) => new Promise((listo) => setTimeout(listo, ms));

export async function hasta(condicion: () => boolean | Promise<boolean>, que: string, ms = 30_000): Promise<void> {
  const limite = Date.now() + ms;
  while (!(await condicion())) {
    if (Date.now() > limite) throw new Error(`No ocurrió: ${que}`);
    await dormir(100);
  }
}

/** Bytes que la base ha enviado a todos los navegadores simulados: lo que Firebase cobra, sin TLS. */
export function descargado(): number {
  return [...enchufes].reduce((suma, enchufe) => suma + enchufe.bytesRead, 0);
}
