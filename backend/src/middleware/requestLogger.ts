import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';

/**
 * Uma linha JSON por requisição, com rota, status e duração (RNF19), para medir
 * o tempo de resposta em produção (RNF07). Registra só o caminho, sem a query
 * string: o callback do LinkedIn traz `code` e `state` nela (RNF21).
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    logger.info('Requisição', {
      method: req.method,
      path: req.originalUrl.split('?')[0],
      status: res.statusCode,
      durationMs: Math.round(durationMs),
    });
  });

  next();
}
