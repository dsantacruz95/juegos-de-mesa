// La ruleta de Trivia, sin emuladores: `npm run test:trivia-escena`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5199;

export default defineConfig({
  testDir: '.',
  testMatch: 'escena.spec.ts',
  outputDir: '../../node_modules/.cache/trivia-escena-resultados',
  workers: 1,
  timeout: 90_000,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    launchOptions: {
      // Chrome no resuelve ningún nombre de fuera, así que el proyecto real es inalcanzable.
      args: [
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost',
        // Sin tarjeta gráfica, como en GitHub, WebGL lo dibuja el procesador. `SIN_TARJETA` lo fuerza aquí.
        '--enable-unsafe-swiftshader',
        ...(process.env.SIN_TARJETA ? ['--disable-gpu', '--use-angle=swiftshader'] : []),
      ],
    },
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/trivia/`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-trivia-escena' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
