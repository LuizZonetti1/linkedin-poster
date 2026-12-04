import { createContext, type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { toApiError } from '../lib/apiError';
import { linkedinService } from '../services/linkedinService';
import type { LinkedInStatus } from '../types/linkedin';

export type LinkedInStatusContextValue = {
  /** null enquanto carrega ou se a consulta falhou. */
  linkedin: LinkedInStatus | null;
  loading: boolean;
  error: string | null;
  refresh(): Promise<void>;
};

export const LinkedInStatusContext = createContext<LinkedInStatusContextValue | null>(null);

/**
 * Status da conexão com o LinkedIn, compartilhado pelas telas logadas: o cabeçalho
 * e o aviso de expiração (RF04, RF06), o Editor (RN06) e a tela Conta (UC03).
 */
export function LinkedInStatusProvider({ children }: { children: ReactNode }) {
  const [linkedin, setLinkedin] = useState<LinkedInStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setLinkedin(await linkedinService.getStatus());
      setError(null);
    } catch (caught) {
      setError(toApiError(caught).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo(
    () => ({ linkedin, loading, error, refresh }),
    [linkedin, loading, error, refresh],
  );

  return <LinkedInStatusContext.Provider value={value}>{children}</LinkedInStatusContext.Provider>;
}
