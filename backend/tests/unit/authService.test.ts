import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { verifySessionToken } from '../../src/lib/jwt';
import { authService } from '../../src/services/authService';
import { AppError } from '../../src/types/AppError';
import { createUser, DEFAULT_EMAIL, DEFAULT_PASSWORD, db } from '../helpers/db';

describe('authService', () => {
  describe('login', () => {
    it('devolve um token de sessão do próprio usuário', async () => {
      const user = await createUser();

      const result = await authService.login({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD });

      expect(verifySessionToken(result.token)).toBe(user.id);
      expect(result.user).toEqual({ id: user.id, email: DEFAULT_EMAIL });
    });

    it('lança INVALID_CREDENTIALS quando não há usuário', async () => {
      await expect(
        authService.login({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD }),
      ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS', statusCode: 401 });
    });
  });

  describe('getProfile', () => {
    it('lança 401 se o usuário do token não existe mais', async () => {
      await expect(authService.getProfile('id-apagado')).rejects.toBeInstanceOf(AppError);
    });
  });

  describe('changePassword', () => {
    it('grava a nova senha com bcrypt de custo >= 10 (RNF01)', async () => {
      const user = await createUser();

      await authService.changePassword(user.id, {
        currentPassword: DEFAULT_PASSWORD,
        newPassword: 'nova-senha-456',
        confirmPassword: 'nova-senha-456',
      });

      const stored = (await db.user.findUnique({ where: { id: user.id } })) as {
        passwordHash: string;
      };
      expect(bcrypt.getRounds(stored.passwordHash)).toBeGreaterThanOrEqual(10);
      expect(await bcrypt.compare('nova-senha-456', stored.passwordHash)).toBe(true);
    });

    it('não altera nada quando a senha atual está errada', async () => {
      const user = await createUser();

      await expect(
        authService.changePassword(user.id, {
          currentPassword: 'errada',
          newPassword: 'nova-senha-456',
          confirmPassword: 'nova-senha-456',
        }),
      ).rejects.toMatchObject({ code: 'INVALID_CURRENT_PASSWORD' });

      const stored = (await db.user.findUnique({ where: { id: user.id } })) as {
        passwordHash: string;
      };
      expect(stored.passwordHash).toBe(user.passwordHash);
    });
  });
});
