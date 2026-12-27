// Entrar, salir y borrar la cuenta, contra el emulador con cuentas de Google simuladas y sin correo.
import { signInAnonymously } from 'firebase/auth';
import { afterAll, expect, it } from 'vitest';
import { borrarCuentaDe, cerrarSesionDe, cuentaDe, entrarDePrueba, sesionDe } from '../../src/sala/firebase/sesion';
import { cerrarSesiones, nuevoAcceso } from './apoyo';

afterAll(cerrarSesiones);

it('de la cuenta solo se usa nombre y foto, sin correo, y es la misma persona en otro equipo', async () => {
  const [celular, tablet] = [await nuevoAcceso(), await nuevoAcceso()];
  await entrarDePrueba(celular.auth, 'repetida', 'Ana Prueba');
  await entrarDePrueba(tablet.auth, 'repetida', 'Ana Prueba');
  const cuenta = cuentaDe(celular.auth.currentUser)!;
  expect(cuenta).toEqual({
    uid: sesionDe(tablet).uid,
    nombre: 'Ana Prueba',
    foto: 'https://lh3.googleusercontent.com/a/repetida',
  });
  expect(celular.auth.currentUser!.email).toBeNull();
});

it('sin entrar, con sesión anónima o después de salir no hay sesión de salas', async () => {
  const acceso = await nuevoAcceso();
  expect(() => sesionDe(acceso)).toThrow('sin_cuenta');
  await signInAnonymously(acceso.auth);
  expect(cuentaDe(acceso.auth.currentUser)).toBeNull();
  expect(() => sesionDe(acceso)).toThrow('sin_cuenta');
  await entrarDePrueba(acceso.auth, 'sale');
  expect(sesionDe(acceso).uid).toBeTruthy();
  await cerrarSesionDe(acceso.auth);
  expect(() => sesionDe(acceso)).toThrow('sin_cuenta');
});

it('borrar la cuenta la elimina: al entrar otra vez es alguien nuevo', async () => {
  const acceso = await nuevoAcceso();
  await entrarDePrueba(acceso.auth, 'se-borra');
  const antes = sesionDe(acceso).uid;
  await borrarCuentaDe(acceso.auth);
  expect(cuentaDe(acceso.auth.currentUser)).toBeNull();
  await entrarDePrueba(acceso.auth, 'se-borra');
  expect(sesionDe(acceso).uid).not.toBe(antes);
});
