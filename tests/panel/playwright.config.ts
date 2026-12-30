// El panel: `pantalla`, con datos inventados; `salas`, con partidas de verdad contra los emuladores. `npm run test:panel`.
import { defineConfig } from '@playwright/test';

const PUERTO = 5200;
const PUERTO_SALAS = 5201;
const CACHE = process.env.CACHE_VITE ?? 'node_modules/.vite-panel';
const servidor = (config: string, puerto: number, cache: string) => ({
  command: `npx vite ${config} --host 127.0.0.1 --port ${puerto} --strictPort --bypass-lock`,
  cwd: '../..',
  url: `http://127.0.0.1:${puerto}/panel/`,
  env: { CACHE_VITE: cache },
  reuseExistingServer: false,
  timeout: 120_000,
});

export default defineConfig({
  testDir: '.',
  outputDir: '../../node_modules/.cache/panel-resultados',
  workers: 1,
  timeout: 120_000,
  // La primera visita espera a que Vite prepare las páginas.
  expect: { timeout: 20_000 },
  retries: process.env.GITHUB_ACTIONS ? 2 : 0,
  reporter: process.env.GITHUB_ACTIONS ? [['list'], ['github']] : 'list',
  use: {
    channel: 'chrome',
    contextOptions: { reducedMotion: 'reduce' },
    // Chrome no resuelve ningún nombre de fuera, así que el proyecto real es inalcanzable.
    launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'] },
  },
  projects: [
    { name: 'pantalla', testMatch: 'pantalla.spec.ts', use: { baseURL: `http://127.0.0.1:${PUERTO}/` } },
    { name: 'salas', testMatch: 'salas.spec.ts', use: { baseURL: `http://127.0.0.1:${PUERTO_SALAS}/` } },
  ],
  webServer: [servidor('-c tests/panel/vite.config.ts', PUERTO, `${CACHE}-pantalla`), servidor('--mode emulador', PUERTO_SALAS, `${CACHE}-salas`)],
});
