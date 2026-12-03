import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    exclude: ['proto/**', 'node_modules/**'],
    testTimeout: 60_000,
  },
});
