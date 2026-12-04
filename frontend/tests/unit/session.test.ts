import { beforeEach, describe, expect, it } from 'vitest';
import { isTokenExpired, storedSession } from '../../src/lib/session';
import { fakeJwt, installMemoryStorage } from '../helpers/memoryStorage';

const NOW = Date.UTC(2026, 11, 4, 12, 0, 0);
const user = { id: '7b1c7a52-3f7a-4a39-9f4f-6f0f2c1d9a10', email: 'eu@exemplo.com' };

describe('isTokenExpired (RN09)', () => {
  it('aceita token com exp no futuro', () => {
    const token = fakeJwt({ sub: user.id, exp: NOW / 1000 + 60 });
    expect(isTokenExpired(token, NOW)).toBe(false);
  });

  it('recusa token com exp no passado ou agora', () => {
    expect(isTokenExpired(fakeJwt({ exp: NOW / 1000 - 1 }), NOW)).toBe(true);
    expect(isTokenExpired(fakeJwt({ exp: NOW / 1000 }), NOW)).toBe(true);
  });

  it('trata token sem exp ou mal formado como vencido', () => {
    expect(isTokenExpired(fakeJwt({ sub: user.id }), NOW)).toBe(true);
    expect(isTokenExpired('nao-e-um-jwt', NOW)).toBe(true);
    expect(isTokenExpired('a.%%%.c', NOW)).toBe(true);
  });
});

describe('storedSession', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('salva, lê e apaga a sessão', () => {
    const session = { token: fakeJwt({ exp: NOW / 1000 + 60 }), user };
    storedSession.save(session);

    expect(storedSession.read()).toEqual(session);
    expect(storedSession.readToken()).toBe(session.token);

    storedSession.clear();
    expect(storedSession.read()).toBeNull();
    expect(storedSession.readToken()).toBeNull();
  });

  it('ignora conteúdo inválido no localStorage', () => {
    localStorage.setItem('linkpost:session', '{quebrado');
    expect(storedSession.read()).toBeNull();

    localStorage.setItem('linkpost:session', JSON.stringify({ token: 'x' }));
    expect(storedSession.read()).toBeNull();

    localStorage.setItem('linkpost:session', JSON.stringify({ token: 1, user }));
    expect(storedSession.read()).toBeNull();
  });
});
