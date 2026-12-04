import { defineConfig } from 'vitest/config';

// Testes da lógica pura do front (lib/), sem navegador: ambiente node.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // Sem o localStorage nativo do Node (que avisa por falta de --localstorage-file):
    // os testes instalam um em memória (tests/helpers/memoryStorage.ts).
    execArgv: ['--no-experimental-webstorage'],
    restoreMocks: true,
    unstubGlobals: true,
    env: {
      VITE_API_URL: 'http://api.teste',
    },
  },
});
