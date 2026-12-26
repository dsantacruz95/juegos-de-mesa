import { defineConfig } from 'vitest/config';

// Reglas y adaptadores, contra los emuladores: `npm run test:firebase`.
export default defineConfig({
  test: {
    include: ['tests/firebase/**/*.test.ts'],
    setupFiles: ['tests/firebase/solo-local.ts'],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
