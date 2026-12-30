import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { arranque } from './src/arranque.ts';

export default defineConfig({
  // Rutas relativas: el sitio funciona bajo cualquier subruta de GitHub Pages.
  base: './',
  // Dos servidores no comparten caché: cada quien pone la suya para trabajar a la vez.
  cacheDir: process.env.CACHE_VITE ?? 'node_modules/.vite',
  plugins: [react(), arranque()],
  build: {
    rolldownOptions: {
      input: {
        portada: resolve(import.meta.dirname, 'index.html'),
        zas: resolve(import.meta.dirname, 'zas/index.html'),
        bichos: resolve(import.meta.dirname, 'bichos/index.html'),
        bingo: resolve(import.meta.dirname, 'bingo/index.html'),
        impostor: resolve(import.meta.dirname, 'impostor/index.html'),
        ocholocos: resolve(import.meta.dirname, 'ocho-locos/index.html'),
        ludo: resolve(import.meta.dirname, 'ludo/index.html'),
        trivia: resolve(import.meta.dirname, 'trivia/index.html'),
        privacidad: resolve(import.meta.dirname, 'privacidad/index.html'),
        panel: resolve(import.meta.dirname, 'panel/index.html'),
      },
    },
  },
  test: {
    include: ['tests/*.test.ts'],
  },
});
