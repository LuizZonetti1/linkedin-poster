import type { NextFunction, Request, Response } from 'express';
import { logger } from '../lib/logger';
import { AppError } from '../types/AppError';

/** Rota sem query string: o callback do OAuth traz `code` e `state` na URL. */
function routeOf(req: Request) {
  return `${req.method} ${req.baseUrl}${req.path}`;
}

/**
 * Resume um erro inesperado para o log sem vazar dados. Erros do Prisma podem
 * repetir na mensagem os argumentos da consulta (token do LinkedIn, hash de senha),
 * então deles só registramos nome e código (RNF21).
 */
function describeError(error: unknown) {
  if (!(error instanceof Error)) {
    return { name: typeof error };
  }
  const code = (error as { code?: unknown }).code;
  if (error.name.startsWith('PrismaClient')) {
    return { name: error.name, code };
  }
  return { name: error.name, code, message: error.message, stack: error.stack };
}

function bodyParserErrorType(error: unknown) {
  if (typeof error === 'object' && error !== null && 'type' in error) {
    return (error as { type?: unknown }).type;
  }
  return undefined;
}

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError('NOT_FOUND', 'Rota não encontrada.', 404));
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction) {
  let appError: AppError | undefined;

  if (error instanceof AppError) {
    appError = error;
  } else if (bodyParserErrorType(error) === 'entity.parse.failed') {
    appError = new AppError('INVALID_JSON', 'O corpo da requisição não é um JSON válido.', 400);
  }

  if (appError) {
    logger.warn('Requisição recusada', {
      route: routeOf(req),
      status: appError.statusCode,
      code: appError.code,
    });
    res.status(appError.statusCode).json({
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.fields && { fields: appError.fields }),
      },
    });
    return;
  }

  logger.error('Erro inesperado', {
    route: routeOf(req),
    status: 500,
    error: describeError(error),
  });
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Erro inesperado no servidor. Tente novamente em instantes.',
    },
  });
}
