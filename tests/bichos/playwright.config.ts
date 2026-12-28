// BICHOS en el navegador, contra los emuladores: `npm run test:bichos`.
// El banco de pantalla no usa salas y corre solo: `npx playwright test -c tests/bichos/playwright.config.ts banco`.
import { defineConfig } from '@playwright/test';

const PUERTO = Number(process.env.PUERTO ?? 5182);

export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/bichos-resultados',
  // Cada prueba tiene su sala, así que pueden ir a la vez.
  fullyParallel: true,
  workers: 2,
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
  projects: [
    { name: 'banco', testMatch: 'banco.spec.ts', use: { viewport: { width: 360, height: 640 }, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'pc', testMatch: ['pc.spec.ts', 'vida.spec.ts', 'emotes.spec.ts', 'expansion.spec.ts', 'siesta.spec.ts', 'vida-expansion.spec.ts'], use: { viewport: { width: 1366, height: 768 } } },
    {
      name: 'salas',
      testMatch: 'sala.spec.ts',
      // Varias personas en la misma máquina, que en GitHub va lenta y a tirones.
      timeout: 150_000,
      expect: { timeout: 20_000 },
      use: { actionTimeout: 20_000 },
    },
  ],
  webServer: {
    command: `npx vite --mode emulador --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/bichos/`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-bichos' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
