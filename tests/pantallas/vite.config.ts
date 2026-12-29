// Las páginas de verdad, con la cuenta y las salas en memoria: ni Google, ni Firebase, ni emuladores.
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { arranque } from '../../src/arranque.ts';

const FALSOS: [string, string][] = [
  ['/src/sala/firebase/sitio.ts', resolve(import.meta.dirname, 'falsos/sitio.ts')],
  ['/src/ui/servicios.ts', resolve(import.meta.dirname, 'falsos/servicios.ts')],
];

export default defineConfig({
  root: resolve(import.meta.dirname, '../..'),
  base: './',
  cacheDir: process.env.CACHE_VITE ?? 'node_modules/.vite-pantallas',
  // Los `node_modules` pueden ser un enlace a otra carpeta.
  server: { fs: { strict: false } },
  plugins: [
    react(),
    arranque(),
    {
      name: 'salas-en-memoria',
      enforce: 'pre',
      async resolveId(id, desde) {
        if (!desde || !id.startsWith('.')) return null;
        const real = await this.resolve(id, desde, { skipSelf: true });
        const ruta = real?.id.replaceAll('\\', '/').split('?')[0];
        return FALSOS.find(([fin]) => ruta?.endsWith(fin))?.[1] ?? null;
      },
    },
  ],
});
