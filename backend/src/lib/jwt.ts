import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../types/AppError';

const ALGORITHM = 'HS256';

/**
 * Cada token carrega a sua finalidade em `typ`, para que um `state` do OAuth
 * não sirva como sessão e vice-versa.
 */
type TokenPurpose = 'session' | 'linkedin_state';

function sign(userId: string, purpose: TokenPurpose, expiresIn: SignOptions['expiresIn']) {
  return jwt.sign({ typ: purpose }, env.JWT_SECRET, {
    algorithm: ALGORITHM,
    subject: userId,
    expiresIn,
  });
}

/** Devolve o userId ou lança `TokenExpiredError` / `JsonWebTokenError`. */
function verify(token: string, purpose: TokenPurpose): string {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [ALGORITHM] }) as JwtPayload;

  if (payload.typ !== purpose || typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new jwt.JsonWebTokenError('token com finalidade inválida');
  }
  return payload.sub;
}

// RN09: sessão no site expira em JWT_EXPIRES_IN (7 dias)
export function signSessionToken(userId: string) {
  return sign(userId, 'session', env.JWT_EXPIRES_IN as SignOptions['expiresIn']);
}

export function verifySessionToken(token: string): string {
  try {
    return verify(token, 'session');
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new AppError('SESSION_EXPIRED', 'Sua sessão expirou. Entre novamente.', 401);
    }
    throw new AppError('UNAUTHORIZED', 'Sessão inválida. Entre novamente.', 401);
  }
}

// RNF05: o `state` do OAuth é assinado e vale 10 minutos
export const OAUTH_STATE_TTL_SECONDS = 10 * 60;

export function signOAuthState(userId: string) {
  return sign(userId, 'linkedin_state', OAUTH_STATE_TTL_SECONDS);
}

/** Devolve o userId do `state` ou `null` se ele for inválido ou estiver vencido. */
export function verifyOAuthState(state: string): string | null {
  try {
    return verify(state, 'linkedin_state');
  } catch {
    return null;
  }
}
