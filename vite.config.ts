import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Rutas relativas: el sitio funciona bajo cualquier subruta de GitHub Pages.
  base: './',
  plugins: [react()],
  build: {
    rolldownOptions: {
      input: {
        portada: resolve(import.meta.dirname, 'index.html'),
        zas: resolve(import.meta.dirname, 'zas/index.html'),
        bichos: resolve(import.meta.dirname, 'bichos/index.html'),
      },
    },
  },
  test: {
    include: ['tests/*.test.ts'],
  },
});
