// BINGO con salas de verdad contra los emuladores: parte de `npm run test:bingo`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5189;

export default defineConfig({
  testDir: '.',
  testMatch: 'sala.spec.ts',
  outputDir: '../../node_modules/.cache/bingo-salas-resultados',
  workers: 1,
  // Varias personas en la misma máquina, que en GitHub va lenta y a tirones.
  timeout: 240_000,
  expect: { timeout: 20_000 },
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    actionTimeout: 20_000,
    launchOptions: {
      // Chrome no resuelve ningún nombre de fuera, así que el proyecto real es inalcanzable.
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite --mode emulador --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/bingo/`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-bingo-salas' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
