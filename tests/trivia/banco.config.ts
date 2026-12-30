// Las pantallas de Trivia, sin salas ni emuladores: `npm run test:trivia-pantallas`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5197;

export default defineConfig({
  testDir: '.',
  testMatch: 'banco.spec.ts',
  outputDir: '../../node_modules/.cache/trivia-banco-resultados',
  workers: 1,
  timeout: 90_000,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/tests/trivia/`,
    channel: 'chrome',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    // En GitHub no hay tarjeta gráfica: solo las pruebas que lo piden encienden el movimiento.
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: {
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/tests/trivia/banco.html`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-trivia-banco' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
