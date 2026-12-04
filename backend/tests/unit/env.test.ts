import { describe, expect, it } from 'vitest';
import { parseEnv } from '../../src/config/env';
import { testEnv } from '../helpers/testEnv';

describe('parseEnv', () => {
  it('aceita um ambiente completo', () => {
    const env = parseEnv(testEnv);

    expect(env.PORT).toBe(3333);
    expect(env.LINKEDIN_API_VERSION).toBe('202611');
  });

  it('aplica os padrões de PORT, NODE_ENV e JWT_EXPIRES_IN (RN09)', () => {
    const { PORT: _port, NODE_ENV: _nodeEnv, JWT_EXPIRES_IN: _expires, ...rest } = testEnv;

    const env = parseEnv(rest);

    expect(env.PORT).toBe(3333);
    expect(env.NODE_ENV).toBe('development');
    expect(env.JWT_EXPIRES_IN).toBe('7d');
  });

  it('recusa quando falta uma variável obrigatória e cita o nome dela', () => {
    const { LINKEDIN_CLIENT_SECRET: _secret, ...rest } = testEnv;

    expect(() => parseEnv(rest)).toThrow(/LINKEDIN_CLIENT_SECRET/);
  });

  it('recusa uma versão da API do LinkedIn fora do formato AAAAMM (RNF18)', () => {
    expect(() => parseEnv({ ...testEnv, LINKEDIN_API_VERSION: '2026-11' })).toThrow(
      /LINKEDIN_API_VERSION/,
    );
  });

  it('recusa JWT_SECRET curto', () => {
    expect(() => parseEnv({ ...testEnv, JWT_SECRET: 'curto' })).toThrow(/JWT_SECRET/);
  });

  it('não expõe valores na mensagem de erro', () => {
    const secret = 'valor-secreto-que-nao-pode-aparecer';

    expect(() => parseEnv({ ...testEnv, DATABASE_URL: secret })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining(secret) }),
    );
  });
});
