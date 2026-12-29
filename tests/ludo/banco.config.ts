// Las pantallas de Ludo, sin emuladores: `npm run test:ludo-pantallas`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5192;

export default defineConfig({
  testDir: '.',
  testMatch: ['banco.spec.ts', 'objetos.spec.ts'],
  outputDir: '../../node_modules/.cache/ludo-pantallas-resultados',
  workers: 1,
  timeout: 90_000,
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
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/ludo/`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-ludo-pantallas' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
