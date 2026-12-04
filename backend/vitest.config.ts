import { defineConfig } from 'vitest/config';
import { testEnv } from './tests/helpers/testEnv.ts';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: testEnv,
  },
});
