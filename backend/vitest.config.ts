import { defineConfig } from 'vitest/config';
import { testEnv } from './tests/helpers/testEnv.ts';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
    restoreMocks: true,
    unstubGlobals: true,
    env: testEnv,
    // RNF16: meta de 70% de linhas nos services (yarn test:coverage)
    coverage: {
      provider: 'v8',
      include: ['src/services/**'],
      reporter: ['text', 'html'],
      reportsDirectory: 'coverage',
      thresholds: { lines: 70 },
    },
  },
});
