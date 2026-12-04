import { createContext, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { setUnauthorizedListener } from '../lib/api';
import { isTokenExpired, type Session, storedSession } from '../lib/session';
import { authService } from '../services/authService';
import type { User } from '../types/auth';

const SESSION_EXPIRED_MESSAGE = 'Sua sessão expirou. Entre novamente.';

export type AuthContextValue = {
  user: User | null;
  isAuthenticated: boolean;
  /** Aviso para a tela de login, como o de sessão expirada (UC01 A1). */
  notice: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): void;
  clearNotice(): void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Sessão salva, se ainda não venceu (RN09: 7 dias). */
function initialState(): { session: Session | null; notice: string | null } {
  const session = storedSession.read();
  if (!session) return { session: null, notice: null };
  if (isTokenExpired(session.token)) {
    storedSession.clear();
    return { session: null, notice: SESSION_EXPIRED_MESSAGE };
  }
  return { session, notice: null };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialState);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await authService.login(email, password);
    storedSession.save(session);
    setState({ session, notice: null });
  }, []);

  /** UC07: descarta a sessão neste navegador. */
  const signOut = useCallback(() => {
    storedSession.clear();
    setState({ session: null, notice: null });
  }, []);

  const clearNotice = useCallback(() => {
    setState((current) => ({ ...current, notice: null }));
  }, []);

  // Qualquer 401 da API (token vencido ou inválido) encerra a sessão (UC01 A1).
  useEffect(() => {
    setUnauthorizedListener(() => {
      storedSession.clear();
      setState({ session: null, notice: SESSION_EXPIRED_MESSAGE });
    });
    return () => setUnauthorizedListener(null);
  }, []);

  // Login ou logout em outra aba do mesmo navegador.
  useEffect(() => {
    function handleStorage() {
      setState((current) => ({ ...current, session: storedSession.read() }));
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: state.session?.user ?? null,
      isAuthenticated: state.session !== null,
      notice: state.notice,
      signIn,
      signOut,
      clearNotice,
    }),
    [state, signIn, signOut, clearNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
