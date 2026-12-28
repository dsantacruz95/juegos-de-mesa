// BINGO en el navegador, sin emuladores: `npx playwright test -c tests/bingo/playwright.config.ts`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5185;

export default defineConfig({
  testDir: '.',
  // Las pantallas tienen su propia configuración.
  testMatch: 'escena.spec.ts',
  outputDir: '../../node_modules/.cache/bingo-resultados',
  // La escena en 3D pesa: de una en una.
  workers: 1,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/tests/bingo/`,
    channel: 'chrome',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    // En GitHub no hay tarjeta gráfica: solo las pruebas de la escena encienden el movimiento.
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: {
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/tests/bingo/escena.html`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-bingo' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
