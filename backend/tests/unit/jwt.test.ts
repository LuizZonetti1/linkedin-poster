import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import {
  OAUTH_STATE_TTL_SECONDS,
  signOAuthState,
  signSessionToken,
  verifyOAuthState,
  verifySessionToken,
} from '../../src/lib/jwt';
import { testEnv } from '../helpers/testEnv';

describe('jwt', () => {
  it('assina e confere o token de sessão', () => {
    expect(verifySessionToken(signSessionToken('user-1'))).toBe('user-1');
  });

  it('assina e confere o state do OAuth', () => {
    expect(verifyOAuthState(signOAuthState('user-1'))).toBe('user-1');
  });

  it('o state do OAuth vale 10 minutos (RNF05)', () => {
    const payload = jwt.decode(signOAuthState('user-1')) as jwt.JwtPayload;

    expect(OAUTH_STATE_TTL_SECONDS).toBe(600);
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(600);
  });

  it('não aceita token de sessão como state, nem state como sessão', () => {
    expect(verifyOAuthState(signSessionToken('user-1'))).toBeNull();
    expect(() => verifySessionToken(signOAuthState('user-1'))).toThrow();
  });

  it('recusa state vencido ou adulterado (RNF05)', () => {
    const expired = jwt.sign(
      { typ: 'linkedin_state', exp: Math.floor(Date.now() / 1000) - 1 },
      testEnv.JWT_SECRET,
      { subject: 'user-1' },
    );
    const tampered = `${signOAuthState('user-1')}x`;

    expect(verifyOAuthState(expired)).toBeNull();
    expect(verifyOAuthState(tampered)).toBeNull();
    expect(verifyOAuthState('lixo')).toBeNull();
  });

  it('recusa token com algoritmo "none"', () => {
    const unsigned = jwt.sign({ typ: 'session' }, '', { algorithm: 'none', subject: 'user-1' });

    expect(() => verifySessionToken(unsigned)).toThrow();
  });
});
