// Modo mesa en el navegador, sin emuladores: `npx playwright test -c tests/mesa/playwright.config.ts`.
// Se prueba el build, aparte de `dist/`, para que otros cambios en curso no recarguen la página.
import { defineConfig } from '@playwright/test';

const PUERTO = 5181;
const SALIDA = 'node_modules/.cache/mesa-dist';

export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/mesa-resultados',
  workers: 2,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  // En GitHub, además, cada fallo queda anotado en la página de la ejecución.
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    launchOptions: {
      // Como en la configuración de las salas: Chrome no resuelve ningún nombre de fuera.
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'],
    },
  },
  webServer: {
    command: `npx vite build --outDir ${SALIDA} --emptyOutDir && npx vite preview --outDir ${SALIDA} --host 127.0.0.1 --port ${PUERTO} --strictPort`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/zas/`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
