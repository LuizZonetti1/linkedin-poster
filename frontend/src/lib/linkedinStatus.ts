import type { ConnectResult, LinkedInStatus } from '../types/linkedin';
import { daysUntil, formatDate, formatShortDate } from './format';

/** "Conectado até 01/02/2027" (no celular, "Conectado até 01/02"). RF04. */
export function connectionSummary(linkedin: LinkedInStatus, short = false) {
  switch (linkedin.status) {
    case 'CONNECTED':
    case 'EXPIRING_SOON': {
      const expiresAt = linkedin.expiresAt ?? '';
      return `Conectado até ${short ? formatShortDate(expiresAt) : formatDate(expiresAt)}`;
    }
    case 'EXPIRED':
      return 'Conexão expirada';
    case 'NOT_CONNECTED':
      return 'LinkedIn não conectado';
  }
}

/** RF06/RN10: aviso dos últimos 7 dias ou da conexão já expirada. */
export function expiryWarning(linkedin: LinkedInStatus, now = Date.now()) {
  if (linkedin.status === 'EXPIRED') {
    return 'Sua conexão com o LinkedIn expirou. Reconecte para continuar publicando.';
  }
  if (linkedin.status === 'EXPIRING_SOON' && linkedin.expiresAt) {
    const days = daysUntil(linkedin.expiresAt, now);
    const when = days <= 1 ? 'em menos de 1 dia' : `em ${days} dias`;
    return `Sua conexão com o LinkedIn expira ${when}. Reconecte para continuar publicando.`;
  }
  return null;
}

/**
 * RN06: só publica com a conexão válida. Sem status (consulta falhou) deixa tentar:
 * a API confere de novo e responde com o motivo.
 */
export function canPublishWith(linkedin: LinkedInStatus | null) {
  return (
    linkedin === null || linkedin.status === 'CONNECTED' || linkedin.status === 'EXPIRING_SOON'
  );
}

/** UC03: mensagem para o resultado do OAuth que volta em `/conta?status=`. */
export const CONNECT_RESULT_MESSAGE: Record<ConnectResult, { ok: boolean; message: string }> = {
  ok: { ok: true, message: 'Conta do LinkedIn conectada. Já dá para publicar.' },
  cancelled: { ok: false, message: 'A conexão foi cancelada no LinkedIn.' },
  invalid_state: {
    ok: false,
    message: 'Não foi possível confirmar a autorização, ou ela venceu. Conecte de novo.',
  },
  error: {
    ok: false,
    message: 'O LinkedIn não respondeu. Tente conectar de novo em alguns minutos.',
  },
};

export function isConnectResult(value: string | null): value is ConnectResult {
  return value !== null && Object.hasOwn(CONNECT_RESULT_MESSAGE, value);
}
