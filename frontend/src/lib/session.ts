import type { User } from '../types/auth';

/** Sessão salva no navegador: o JWT da API e o usuário logado. */
export type Session = {
  token: string;
  user: User;
};

const STORAGE_KEY = 'linkpost:session';

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false;
  const { token, user } = value as Partial<Session>;
  return (
    typeof token === 'string' &&
    typeof user === 'object' &&
    user !== null &&
    typeof user.id === 'string' &&
    typeof user.email === 'string'
  );
}

/**
 * Lê o `exp` do JWT, sem validar a assinatura: só serve para não abrir o app com
 * uma sessão já vencida (RN09). Quem valida o token de verdade é a API.
 */
export function isTokenExpired(token: string, now = Date.now()) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return true;
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const { exp } = JSON.parse(json) as { exp?: unknown };
    return typeof exp !== 'number' || exp * 1000 <= now;
  } catch {
    return true;
  }
}

export const storedSession = {
  read(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      return isSession(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },

  readToken(): string | null {
    return storedSession.read()?.token ?? null;
  },

  save(session: Session) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  },
};
