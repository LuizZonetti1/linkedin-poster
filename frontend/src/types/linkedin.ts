/** RN10: EXPIRING_SOON nos últimos 7 dos 60 dias da conexão. */
export type ConnectionStatus = 'NOT_CONNECTED' | 'CONNECTED' | 'EXPIRING_SOON' | 'EXPIRED';

export type LinkedInStatus = {
  status: ConnectionStatus;
  expiresAt: string | null;
  connectedAt: string | null;
};

/** Resultado do OAuth que a API devolve em `/conta?status=`. */
export type ConnectResult = 'ok' | 'cancelled' | 'invalid_state' | 'error';
