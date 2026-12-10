import { env } from '../config/env';
import { prisma } from '../data/prisma';
import { signOAuthState, verifyOAuthState } from '../lib/jwt';
import { linkedinClient } from '../lib/linkedinClient';
import { describeError, logger } from '../lib/logger';
import type { LinkedInCallbackQuery } from '../schemes/linkedinSchemes';
import { AppError } from '../types/AppError';

/** Rota do front que mostra a conexão com o LinkedIn (tela Conta). */
export const FRONTEND_LINKEDIN_PATH = '/conta';

// RN10: a conexão vale 60 dias e o aviso aparece nos últimos 7
export const EXPIRY_WARNING_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type ConnectionStatus = 'NOT_CONNECTED' | 'CONNECTED' | 'EXPIRING_SOON' | 'EXPIRED';

/** Resultado do callback, enviado ao front em `?status=`. */
export type CallbackResult = 'ok' | 'cancelled' | 'invalid_state' | 'error';

function frontendRedirect(result: CallbackResult) {
  const url = new URL(FRONTEND_LINKEDIN_PATH, env.FRONTEND_URL);
  url.searchParams.set('status', result);
  return url.toString();
}

function statusFor(expiresAt: Date, now = Date.now()): ConnectionStatus {
  const remaining = expiresAt.getTime() - now;
  if (remaining <= 0) return 'EXPIRED';
  if (remaining <= EXPIRY_WARNING_DAYS * DAY_MS) return 'EXPIRING_SOON';
  return 'CONNECTED';
}

export const linkedinService = {
  /** UC03 passos 3-4: URL de autorização com `state` assinado de 10 minutos (RNF05). */
  getAuthorizationUrl(userId: string) {
    return linkedinClient.buildAuthorizationUrl(signOAuthState(userId));
  },

  /**
   * UC03 passos 6-7. Sempre devolve a URL do front para onde o navegador vai,
   * com o resultado em `?status=`. Só grava algo se tudo der certo.
   */
  async handleCallback(query: LinkedInCallbackQuery): Promise<string> {
    // E2: state ausente, adulterado ou vencido
    const userId = query.state ? verifyOAuthState(query.state) : null;
    if (!userId) return frontendRedirect('invalid_state');

    // E1: o usuário cancelou no LinkedIn
    if (query.error) {
      const cancelled = query.error.startsWith('user_cancelled');
      return frontendRedirect(cancelled ? 'cancelled' : 'error');
    }
    if (!query.code) return frontendRedirect('invalid_state');

    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { id: true } });
      if (!user) return frontendRedirect('invalid_state');

      const token = await linkedinClient.exchangeCodeForToken(query.code);
      const { sub } = await linkedinClient.getUserInfo(token.accessToken);
      const data = {
        personSub: sub,
        accessToken: token.accessToken,
        expiresAt: new Date(Date.now() + token.expiresIn * 1000),
      };

      await prisma.linkedInAccount.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
        select: { id: true },
      });
      return frontendRedirect('ok');
    } catch (error) {
      // E3: LinkedIn indisponível ou recusou; a conexão anterior fica como estava
      logger.error('Falha ao conectar o LinkedIn', { error: describeError(error) });
      return frontendRedirect('error');
    }
  },

  /** RF04/RF06: se está conectado, até quando, e se o aviso de expiração deve aparecer. */
  async getStatus(userId: string) {
    const account = await prisma.linkedInAccount.findUnique({
      where: { userId },
      select: { expiresAt: true, updatedAt: true },
    });

    if (!account) {
      return { status: 'NOT_CONNECTED' as ConnectionStatus, expiresAt: null, connectedAt: null };
    }
    return {
      status: statusFor(account.expiresAt),
      expiresAt: account.expiresAt.toISOString(),
      connectedAt: account.updatedAt.toISOString(),
    };
  },

  /**
   * RN06: credencial para publicar. Lança se não houver conexão ou se ela tiver
   * expirado. Uso interno: o token nunca sai em resposta (RNF21).
   */
  async getActiveCredential(userId: string) {
    const account = await prisma.linkedInAccount.findUnique({
      where: { userId },
      select: { accessToken: true, personSub: true, expiresAt: true },
    });

    if (!account) {
      throw new AppError(
        'LINKEDIN_NOT_CONNECTED',
        'Sua conta do LinkedIn não está conectada. Conecte para publicar.',
        409,
      );
    }
    if (statusFor(account.expiresAt) === 'EXPIRED') {
      throw new AppError(
        'LINKEDIN_TOKEN_EXPIRED',
        'Conexão com o LinkedIn expirou. Reconecte para publicar.',
        409,
      );
    }
    return {
      accessToken: account.accessToken,
      authorUrn: `urn:li:person:${account.personSub}`,
      // RN15: um agendamento só vale até o fim da conexão
      expiresAt: account.expiresAt,
    };
  },

  /** O LinkedIn recusou o token antes do prazo (revogado): marca como expirado. */
  async markCredentialExpired(userId: string) {
    await prisma.linkedInAccount.updateMany({
      where: { userId },
      data: { expiresAt: new Date() },
    });
  },
};
