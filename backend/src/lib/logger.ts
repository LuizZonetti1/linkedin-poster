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
