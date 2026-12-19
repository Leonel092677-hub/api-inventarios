import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    globals: true,
    // class-validator y los decoradores de Nest necesitan reflect-metadata
    // cargado antes que cualquier modulo de la aplicacion.
    setupFiles: ['reflect-metadata', './test/entorno-pruebas.ts'],
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
