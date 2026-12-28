// Las cuentas de las pruebas: se entra por la pantalla, con una cuenta de Google simulada en el emulador.
import type { BrowserContext, Page, Route } from '@playwright/test';

export interface CuentaDePrueba {
  id: string;
  nombre: string;
}

/** La cuenta que tomará este contexto al tocar «Continuar con Google»; sin esto, una nueva cada vez. */
export const elegirCuenta = (contexto: BrowserContext, cuenta: CuentaDePrueba) =>
  contexto.addInitScript((dato) => {
    // En `about:blank` y páginas de error no hay almacenamiento.
    if (location.protocol.startsWith('http')) localStorage.setItem('jdm:cuenta-de-prueba', dato);
  }, JSON.stringify(cuenta));

export const botonDeGoogle = (p: Page) => p.getByRole('button', { name: 'Continuar con Google', exact: true });

/** Cada vez que salga la puerta, se entra tocando su botón. */
export const entrarAlSalirLaPuerta = (p: Page) => p.addLocatorHandler(botonDeGoogle(p), (b) => b.click());

const COLORES = ['#0f766e', '#9d174d', '#6d28d9', '#b45309', '#1d4ed8', '#4d7c0f'];

/** La foto de Google, dibujada aquí: nada sale del equipo. */
export function fotoDePrueba(ruta: Route) {
  const id = new URL(ruta.request().url()).pathname.split('/').at(-1)!;
  const color = COLORES[[...id].reduce((suma, c) => suma + c.charCodeAt(0), 0) % COLORES.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${color}"/><circle cx="32" cy="25" r="12" fill="#fde68a"/><path d="M10 64c2-18 12-24 22-24s20 6 22 24z" fill="#fde68a"/></svg>`;
  return ruta.fulfill({ contentType: 'image/svg+xml', body: svg });
}
