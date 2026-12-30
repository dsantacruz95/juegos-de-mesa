// Trivia con salas contra los emuladores: `npm run test:trivia-salas`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5198;

export default defineConfig({
  testDir: '.',
  testMatch: 'sala.spec.ts',
  outputDir: '../../node_modules/.cache/trivia-salas-resultados',
  workers: 1,
  timeout: 240_000,
  // La primera visita espera a que Vite prepare las páginas.
  expect: { timeout: 20_000 },
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    launchOptions: {
      // Chrome no resuelve ningún nombre de fuera, así que el proyecto real es inalcanzable.
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite --mode emulador --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/trivia/`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-trivia-salas' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
