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

  it('exige https no front e no retorno do OAuth em produção (RNF06)', () => {
    expect(() => parseEnv({ ...testEnv, NODE_ENV: 'production' })).toThrow(
      /FRONTEND_URL: em produção, use uma URL https:\/\/[\s\S]*LINKEDIN_REDIRECT_URI/,
    );
    expect(() =>
      parseEnv({
        ...testEnv,
        NODE_ENV: 'production',
        FRONTEND_URL: 'https://linkpost.exemplo.com',
        LINKEDIN_REDIRECT_URI: 'https://api.linkpost.exemplo.com/linkedin/callback',
        SUPABASE_URL: 'http://127.0.0.1:54321',
      }),
    ).toThrow(/SUPABASE_URL: em produção, use uma URL https:\/\//);

    const env = parseEnv({
      ...testEnv,
      NODE_ENV: 'production',
      FRONTEND_URL: 'https://linkpost.exemplo.com',
      LINKEDIN_REDIRECT_URI: 'https://api.linkpost.exemplo.com/linkedin/callback',
    });
    expect(env.NODE_ENV).toBe('production');
  });

  it('exige a URL e a chave do Supabase, e usa o bucket scheduled-media por padrão (RF19)', () => {
    const { SUPABASE_SECRET_KEY: _key, ...withoutKey } = testEnv;
    expect(() => parseEnv(withoutKey)).toThrow(/SUPABASE_SECRET_KEY/);

    const { SUPABASE_STORAGE_BUCKET: _bucket, ...withoutBucket } = testEnv;
    expect(parseEnv(withoutBucket).SUPABASE_STORAGE_BUCKET).toBe('scheduled-media');

    expect(() => parseEnv({ ...testEnv, SUPABASE_STORAGE_BUCKET: 'Mídia Agendada' })).toThrow(
      /SUPABASE_STORAGE_BUCKET/,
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
