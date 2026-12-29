import type { Page, Route } from '@playwright/test';

/** Nombre, dirección y los toques que llevan a la pantalla. */
export const PARADAS: [nombre: string, url: string, pasos?: (pagina: Page) => Promise<void>][];
export function fotoSimulada(ruta: Route): Promise<void>;
