import type { NextFunction, Request, Response } from 'express';
import { verifySessionToken } from '../lib/jwt';
import { AppError } from '../types/AppError';

/** RNF03: toda rota, exceto login e callback do LinkedIn, exige um JWT válido. */
export function ensureAuthenticated(req: Request, _res: Response, next: NextFunction) {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];

  if (scheme !== 'Bearer' || !token) {
    next(new AppError('UNAUTHORIZED', 'Faça login para continuar.', 401));
    return;
  }

  try {
    req.user = { id: verifySessionToken(token) };
    next();
  } catch (error) {
    next(error);
  }
}
