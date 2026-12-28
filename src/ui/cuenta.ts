// Quién entró, para las pantallas de sala. Sin Firebase: solo nombre y foto.
import { createContext, useContext } from 'react';
import type { Cuenta } from '../sala/firebase/sitio';

export const ContextoCuenta = createContext<Cuenta | null>(null);
export const useCuenta = () => useContext(ContextoCuenta);

/** El nombre de pila, recortado a lo que admite un apodo. Se puede cambiar. */
export const apodoSugerido = (cuenta: Cuenta | null) =>
  Array.from(cuenta?.nombre.trim().split(/\s+/)[0] ?? '')
    .slice(0, 16)
    .join('');
