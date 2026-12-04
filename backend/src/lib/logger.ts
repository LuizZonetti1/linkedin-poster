type Level = 'info' | 'warn' | 'error';

/**
 * Log estruturado em JSON, uma linha por evento (RNF19). Quem chama é responsável
 * por nunca passar token, senha, hash ou conteúdo de arquivo (RNF21).
 * Silencioso nos testes.
 */
function write(level: Level, message: string, data: Record<string, unknown> = {}) {
  if (process.env.NODE_ENV === 'test') return;

  const line = JSON.stringify({ level, time: new Date().toISOString(), message, ...data });
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, data?: Record<string, unknown>) => write('info', message, data),
  warn: (message: string, data?: Record<string, unknown>) => write('warn', message, data),
  error: (message: string, data?: Record<string, unknown>) => write('error', message, data),
};

/**
 * Resume um erro inesperado para o log sem vazar dados. Erros do Prisma podem
 * repetir na mensagem os argumentos da consulta (token do LinkedIn, hash de senha),
 * então deles só registramos nome e código (RNF21).
 */
export function describeError(error: unknown) {
  if (!(error instanceof Error)) {
    return { name: typeof error };
  }
  const code = (error as { code?: unknown }).code;
  if (error.name.startsWith('PrismaClient')) {
    return { name: error.name, code };
  }
  return { name: error.name, code, message: error.message, stack: error.stack };
}
