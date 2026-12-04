import { prisma } from '../data/prisma';
import { signSessionToken } from '../lib/jwt';
import { comparePassword, hashPassword } from '../lib/password';
import type { ChangePasswordInput, LoginInput } from '../schemes/authSchemes';
import { AppError } from '../types/AppError';

/**
 * Hash bcrypt (custo 12) de uma senha qualquer. Comparar contra ele quando o e-mail
 * não existe deixa o tempo de resposta igual ao de uma senha errada, sem revelar
 * quais e-mails estão cadastrados.
 */
const DUMMY_HASH = '$2b$12$6NPaUKaN/vsmJpXj1mT1sO/g1frxsMtjmxb1B22qx9vWyTxrc4i1S';

function invalidSession() {
  return new AppError('UNAUTHORIZED', 'Sessão inválida. Entre novamente.', 401);
}

export const authService = {
  /** UC01: confere a senha e devolve o JWT da sessão (RN09). */
  async login({ email, password }: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, passwordHash: true },
    });

    const passwordMatches = await comparePassword(password, user?.passwordHash ?? DUMMY_HASH);

    if (!user || !passwordMatches) {
      // UC01 E1: não diz qual dos dois está errado
      throw new AppError('INVALID_CREDENTIALS', 'E-mail ou senha incorretos.', 401);
    }

    return {
      token: signSessionToken(user.id),
      user: { id: user.id, email: user.email },
    };
  },

  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, createdAt: true },
    });

    if (!user) throw invalidSession();
    return user;
  },

  /** UC02: troca a senha conferindo a atual (RN12 é validada no schema). */
  async changePassword(userId: string, { currentPassword, newPassword }: ChangePasswordInput) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true },
    });

    if (!user) throw invalidSession();

    if (!(await comparePassword(currentPassword, user.passwordHash))) {
      // 400 e não 401: o front desloga em qualquer 401
      throw new AppError('INVALID_CURRENT_PASSWORD', 'A senha atual está incorreta.', 400, {
        currentPassword: 'A senha atual está incorreta.',
      });
    }

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hashPassword(newPassword) },
      select: { id: true },
    });
  },
};
