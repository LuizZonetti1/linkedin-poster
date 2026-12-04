import { describe, expect, it } from 'vitest';
import {
  CONNECT_RESULT_MESSAGE,
  canPublishWith,
  connectionSummary,
  expiryWarning,
  isConnectResult,
} from '../../src/lib/linkedinStatus';
import type { LinkedInStatus } from '../../src/types/linkedin';

const NOW = Date.UTC(2026, 11, 4, 12);
const DAY = 24 * 60 * 60 * 1000;

function status(value: LinkedInStatus['status'], expiresInDays?: number): LinkedInStatus {
  return {
    status: value,
    expiresAt:
      expiresInDays === undefined ? null : new Date(NOW + expiresInDays * DAY).toISOString(),
    connectedAt: null,
  };
}

describe('connectionSummary (RF04)', () => {
  it('mostra até quando a conexão vale, no formato completo ou curto', () => {
    const connected = {
      status: 'CONNECTED',
      expiresAt: '2027-02-01T15:00:00.000Z',
      connectedAt: null,
    } as const;
    expect(connectionSummary(connected)).toBe('Conectado até 01/02/2027');
    expect(connectionSummary(connected, true)).toBe('Conectado até 01/02');
  });

  it('descreve conexão expirada e ausente', () => {
    expect(connectionSummary(status('EXPIRED', -1))).toBe('Conexão expirada');
    expect(connectionSummary(status('NOT_CONNECTED'))).toBe('LinkedIn não conectado');
  });
});

describe('expiryWarning (RF06, RN10)', () => {
  it('avisa quantos dias faltam nos últimos 7 dias', () => {
    expect(expiryWarning(status('EXPIRING_SOON', 5), NOW)).toBe(
      'Sua conexão com o LinkedIn expira em 5 dias. Reconecte para continuar publicando.',
    );
    expect(expiryWarning(status('EXPIRING_SOON', 0.5), NOW)).toContain('em menos de 1 dia');
  });

  it('avisa a conexão expirada', () => {
    expect(expiryWarning(status('EXPIRED', -1), NOW)).toBe(
      'Sua conexão com o LinkedIn expirou. Reconecte para continuar publicando.',
    );
  });

  it('não avisa quando a conexão está em dia ou não existe', () => {
    expect(expiryWarning(status('CONNECTED', 30), NOW)).toBeNull();
    expect(expiryWarning(status('NOT_CONNECTED'), NOW)).toBeNull();
  });
});

describe('canPublishWith (RN06)', () => {
  it('libera com a conexão válida, mesmo perto de expirar', () => {
    expect(canPublishWith(status('CONNECTED', 30))).toBe(true);
    expect(canPublishWith(status('EXPIRING_SOON', 3))).toBe(true);
  });

  it('bloqueia sem conexão ou com ela expirada', () => {
    expect(canPublishWith(status('NOT_CONNECTED'))).toBe(false);
    expect(canPublishWith(status('EXPIRED', -1))).toBe(false);
  });

  it('deixa tentar se o status não pôde ser consultado (a API decide)', () => {
    expect(canPublishWith(null)).toBe(true);
  });
});

describe('resultado do OAuth em ?status= (UC03)', () => {
  it('reconhece só os valores que a API manda', () => {
    expect(isConnectResult('ok')).toBe(true);
    expect(isConnectResult('cancelled')).toBe(true);
    expect(isConnectResult('invalid_state')).toBe(true);
    expect(isConnectResult('error')).toBe(true);
    expect(isConnectResult('outro')).toBe(false);
    expect(isConnectResult(null)).toBe(false);
    expect(isConnectResult('toString')).toBe(false);
  });

  it('usa a mensagem do UC03 E1 para o cancelamento', () => {
    expect(CONNECT_RESULT_MESSAGE.cancelled.message).toBe('A conexão foi cancelada no LinkedIn.');
  });
});
