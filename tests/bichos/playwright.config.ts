// Banco de pantalla de BICHOS, sin salas: `npx playwright test -c tests/bichos/playwright.config.ts`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5182;

export default defineConfig({
  testDir: '.',
  testMatch: 'banco.spec.ts',
  outputDir: '../../node_modules/.cache/bichos-resultados',
  workers: 1,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    viewport: { width: 360, height: 640 },
    hasTouch: true,
    deviceScaleFactor: 2,
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] },
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PUERTO} --strictPort`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/tests/bichos/banco.html`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
