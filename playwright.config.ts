// Pruebas de navegador con el Chrome instalado, contra los emuladores: `npm run test:navegador`.
import { defineConfig } from '@playwright/test';

export const PUERTO = 5179;

export default defineConfig({
  testDir: 'tests/navegador',
  workers: 1,
  // Los turnos corren en tiempo real y la máquina de GitHub va a tirones. Lo que pase al repetir sale como «flaky».
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  timeout: 150_000,
  expect: { timeout: 20_000 },
  // En GitHub, además, cada fallo queda anotado en la página de la ejecución.
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    viewport: { width: 1280, height: 800 },
    actionTimeout: 20_000,
    launchOptions: {
      // Segunda barrera: Chrome no resuelve ningún nombre de fuera, así que el proyecto real es inalcanzable.
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite --mode emulador --host 127.0.0.1 --port ${PUERTO} --strictPort`,
    url: `http://127.0.0.1:${PUERTO}/zas/`,
    reuseExistingServer: false,
  },
});
