// Las pantallas que rodean a las partidas, sin emuladores: `npx playwright test -c tests/pantallas/playwright.config.ts`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5189;

export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/pantallas-resultados',
  workers: 1,
  timeout: 90_000,
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}/`,
    channel: 'chrome',
    viewport: { width: 390, height: 780 },
    hasTouch: true,
    // Las que miran el movimiento lo encienden.
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] },
  },
  webServer: {
    command: `npx vite -c tests/pantallas/vite.config.ts --host 127.0.0.1 --port ${PUERTO} --strictPort --bypass-lock`,
    cwd: '../..',
    url: `http://127.0.0.1:${PUERTO}/index.html`,
    env: { CACHE_VITE: process.env.CACHE_VITE ?? 'node_modules/.vite-pantallas' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
