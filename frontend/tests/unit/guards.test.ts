import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = join(root, 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

function folders(dir: string) {
  return readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory());
}

describe('estrutura de pastas (RNF15)', () => {
  it.each(['pages', 'components'])('cada pasta de %s tem index.tsx e styles.ts', (kind) => {
    const dir = join(src, kind);
    for (const folder of folders(dir)) {
      const files = readdirSync(join(dir, folder));
      expect(files, `${kind}/${folder}`).toEqual(
        expect.arrayContaining(['index.tsx', 'styles.ts']),
      );
    }
  });
});

describe('nenhum segredo no front (RNF02)', () => {
  // Tudo que começa com VITE_ vai para o JavaScript público.
  const ALLOWED_ENV = ['VITE_API_URL', 'DEV', 'PROD', 'MODE', 'BASE_URL', 'SSR'];

  it('o .env.example do front só tem a URL da API', () => {
    const keys = readFileSync(join(root, '.env.example'), 'utf-8')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => line.split('=')[0]);

    expect(keys).toEqual(['VITE_API_URL']);
  });

  it('o código só lê VITE_API_URL do ambiente', () => {
    const used = new Set<string>();
    for (const file of sourceFiles(src)) {
      for (const match of readFileSync(file, 'utf-8').matchAll(/import\.meta\.env\.(\w+)/g)) {
        if (match[1]) used.add(match[1]);
      }
    }

    expect([...used].filter((name) => !ALLOWED_ENV.includes(name))).toEqual([]);
  });
});

describe('cores só no tema', () => {
  it('nenhuma cor hexadecimal ou rgb fora de styles/theme.ts', () => {
    const offenders = sourceFiles(src)
      .filter((file) => !file.endsWith(join('styles', 'theme.ts')))
      .filter((file) => /#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(readFileSync(file, 'utf-8')));

    expect(offenders).toEqual([]);
  });
});
