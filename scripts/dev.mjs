// Sobe a API e o front juntos a partir da raiz do repositório: `yarn dev`.
// Só usa Node. Ctrl+C encerra os dois; se um cair, o outro é encerrado também.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { styleText } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

const apps = [
  { name: 'api', dir: 'backend', color: 'cyan' },
  { name: 'web', dir: 'frontend', color: 'magenta' },
];

const problems = apps.flatMap(({ dir }) => [
  ...(existsSync(join(root, dir, 'node_modules'))
    ? []
    : [`${dir}: dependências não instaladas. Rode \`yarn\` na raiz.`]),
  ...(existsSync(join(root, dir, '.env'))
    ? []
    : [`${dir}: falta o .env. Copie ${dir}/.env.example para ${dir}/.env e preencha.`]),
]);

if (problems.length > 0) {
  console.error(`Nada foi iniciado:\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}

const running = new Set();
let stopping = false;

function kill(child) {
  if (isWindows) {
    // /T encerra a árvore inteira (cmd → yarn → node), senão a porta fica presa.
    spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-child.pid, 'SIGTERM');
  } catch {
    // O grupo já terminou.
  }
}

function stopAll(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  for (const child of running) kill(child);
}

function forward(stream, prefix, output) {
  createInterface({ input: stream }).on('line', (line) => output.write(`${prefix} ${line}\n`));
}

for (const { name, dir, color } of apps) {
  const prefix = styleText(color, `[${name}]`);
  const child = spawn('yarn -s dev', {
    cwd: join(root, dir),
    shell: true,
    detached: !isWindows,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.stdout.isTTY ? { ...process.env, FORCE_COLOR: '1' } : process.env,
  });

  running.add(child);
  forward(child.stdout, prefix, process.stdout);
  forward(child.stderr, prefix, process.stderr);

  child.on('exit', (code) => {
    running.delete(child);
    // Espera um instante: no Ctrl+C os filhos podem sair antes do SIGINT chegar aqui.
    setTimeout(() => {
      if (stopping) return;
      console.error(`${prefix} parou (código ${code ?? 'sinal'}). Encerrando o outro.`);
      stopAll(code || 1);
    }, 300);
  });
}

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
