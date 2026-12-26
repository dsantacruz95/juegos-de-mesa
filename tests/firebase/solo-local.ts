// Ninguna prueba puede salir de este equipo: cualquier otra conexión falla antes de resolver el nombre.
import net from 'node:net';

const LOCALES = new Set(['127.0.0.1', 'localhost', '::1']);
export const PUERTO_BASE = 9000;

/** Enchufes abiertos contra el emulador de la base, para medir lo descargado. */
export const enchufes = new Set<net.Socket>();

const original = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
  const primero = Array.isArray(args[0]) ? args[0][0] : args[0];
  const opciones = typeof primero === 'object' ? primero : { port: primero, host: typeof args[1] === 'string' ? args[1] : undefined };
  if (!opciones.path && !LOCALES.has(opciones.host ?? 'localhost')) {
    throw new Error(`Prueba intentó salir del equipo: ${opciones.host}`);
  }
  if (Number(opciones.port) === PUERTO_BASE) enchufes.add(this);
  return (original as any).apply(this, args);
} as typeof original;
