import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app';
import { signOAuthState, verifyOAuthState } from '../../src/lib/jwt';
import { authHeader, createUser, db } from '../helpers/db';
import {
  createFakeLinkedIn,
  FAKE_ACCESS_TOKEN,
  FAKE_SUB,
  type FakeLinkedIn,
} from '../helpers/fakeLinkedIn';
import { testEnv } from '../helpers/testEnv';

const DAY_MS = 24 * 60 * 60 * 1000;

function frontendUrl(status: string) {
  return `${testEnv.FRONTEND_URL}/conta?status=${status}`;
}

let linkedin: FakeLinkedIn;

beforeEach(() => {
  linkedin = createFakeLinkedIn();
  linkedin.install();
});

describe('GET /linkedin/auth-url (UC03)', () => {
  it('exige token (RNF03)', async () => {
    const response = await request(app).get('/linkedin/auth-url');

    expect(response.status).toBe(401);
  });

  it('devolve a URL do LinkedIn com um state assinado do usuário (RNF05)', async () => {
    const user = await createUser();

    const response = await request(app)
      .get('/linkedin/auth-url')
      .set('Authorization', authHeader(user.id));

    expect(response.status).toBe(200);
    const url = new URL(response.body.url);
    expect(url.host).toBe('www.linkedin.com');
    expect(url.searchParams.get('scope')).toBe('openid profile w_member_social');
    expect(verifyOAuthState(url.searchParams.get('state') ?? '')).toBe(user.id);
  });
});

describe('GET /linkedin/callback (UC03)', () => {
  it('troca o code, grava a conexão por 60 dias e volta ao front com status=ok', async () => {
    const user = await createUser();
    const before = Date.now();

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: signOAuthState(user.id) });

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe(frontendUrl('ok'));
    const account = (await db.linkedInAccount.findUnique({ where: { userId: user.id } })) as {
      personSub: string;
      accessToken: string;
      expiresAt: Date;
    };
    expect(account.personSub).toBe(FAKE_SUB);
    expect(account.accessToken).toBe(FAKE_ACCESS_TOKEN);
    const expectedExpiry = before + 60 * DAY_MS;
    expect(Math.abs(account.expiresAt.getTime() - expectedExpiry)).toBeLessThan(5_000);
  });

  it('reconectar atualiza a conexão existente em vez de duplicar', async () => {
    const user = await createUser();
    await db.linkedInAccount.create({
      data: { userId: user.id, personSub: 'antigo', accessToken: 'velho', expiresAt: new Date() },
    });

    await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: signOAuthState(user.id) });

    expect(db.linkedInAccount.rows).toHaveLength(1);
    expect(db.linkedInAccount.rows[0]?.accessToken).toBe(FAKE_ACCESS_TOKEN);
  });

  it('recusa state adulterado sem chamar o LinkedIn nem gravar nada (E2, RNF05)', async () => {
    const user = await createUser();

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: `${signOAuthState(user.id)}x` });

    expect(response.headers.location).toBe(frontendUrl('invalid_state'));
    expect(linkedin.calls).toHaveLength(0);
    expect(db.linkedInAccount.rows).toHaveLength(0);
  });

  it('recusa state vencido (mais de 10 minutos) (E2, RNF05)', async () => {
    const user = await createUser();
    const expiredState = jwt.sign(
      { typ: 'linkedin_state', exp: Math.floor(Date.now() / 1000) - 1 },
      testEnv.JWT_SECRET,
      { subject: user.id },
    );

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: expiredState });

    expect(response.headers.location).toBe(frontendUrl('invalid_state'));
    expect(linkedin.calls).toHaveLength(0);
  });

  it('recusa token de sessão usado como state', async () => {
    const user = await createUser();

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: authHeader(user.id).replace('Bearer ', '') });

    expect(response.headers.location).toBe(frontendUrl('invalid_state'));
  });

  it('recusa callback sem state', async () => {
    const response = await request(app).get('/linkedin/callback').query({ code: 'code-123' });

    expect(response.headers.location).toBe(frontendUrl('invalid_state'));
  });

  it('volta com status=cancelled quando o usuário nega a autorização (E1)', async () => {
    const user = await createUser();

    const response = await request(app)
      .get('/linkedin/callback')
      .query({
        error: 'user_cancelled_authorize',
        error_description: 'The user cancelled the authorization',
        state: signOAuthState(user.id),
      });

    expect(response.headers.location).toBe(frontendUrl('cancelled'));
    expect(linkedin.calls).toHaveLength(0);
  });

  it('volta com status=error e mantém a conexão anterior se o LinkedIn falhar (E3)', async () => {
    const user = await createUser();
    const previousExpiry = new Date(Date.now() + 30 * DAY_MS);
    await db.linkedInAccount.create({
      data: {
        userId: user.id,
        personSub: FAKE_SUB,
        accessToken: 'anterior',
        expiresAt: previousExpiry,
      },
    });
    linkedin.fail('oauth.accessToken', 400, { error: 'invalid_request' });

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: signOAuthState(user.id) });

    expect(response.headers.location).toBe(frontendUrl('error'));
    expect(db.linkedInAccount.rows[0]?.accessToken).toBe('anterior');
  });

  it('volta com status=error se o LinkedIn não responder (E3)', async () => {
    const user = await createUser();
    linkedin.networkError('userinfo');

    const response = await request(app)
      .get('/linkedin/callback')
      .query({ code: 'code-123', state: signOAuthState(user.id) });

    expect(response.headers.location).toBe(frontendUrl('error'));
    expect(db.linkedInAccount.rows).toHaveLength(0);
  });
});

describe('GET /linkedin/status (RF04, RF06, RN10)', () => {
  async function statusWithExpiry(expiresAt: Date | null) {
    const user = await createUser();
    if (expiresAt) {
      await db.linkedInAccount.create({
        data: { userId: user.id, personSub: FAKE_SUB, accessToken: FAKE_ACCESS_TOKEN, expiresAt },
      });
    }
    return request(app).get('/linkedin/status').set('Authorization', authHeader(user.id));
  }

  it('exige token (RNF03)', async () => {
    const response = await request(app).get('/linkedin/status');

    expect(response.status).toBe(401);
  });

  it('informa NOT_CONNECTED quando não há conexão', async () => {
    const response = await statusWithExpiry(null);

    expect(response.body).toEqual({ status: 'NOT_CONNECTED', expiresAt: null, connectedAt: null });
  });

  it('informa CONNECTED e a validade quando faltam mais de 7 dias', async () => {
    const expiresAt = new Date(Date.now() + 30 * DAY_MS);

    const response = await statusWithExpiry(expiresAt);

    expect(response.body.status).toBe('CONNECTED');
    expect(response.body.expiresAt).toBe(expiresAt.toISOString());
  });

  it('informa EXPIRING_SOON nos últimos 7 dias', async () => {
    const response = await statusWithExpiry(new Date(Date.now() + 6 * DAY_MS));

    expect(response.body.status).toBe('EXPIRING_SOON');
  });

  it('informa EXPIRED depois do vencimento', async () => {
    const response = await statusWithExpiry(new Date(Date.now() - DAY_MS));

    expect(response.body.status).toBe('EXPIRED');
  });

  it('nunca devolve o token do LinkedIn (RNF21)', async () => {
    const response = await statusWithExpiry(new Date(Date.now() + 30 * DAY_MS));

    expect(JSON.stringify(response.body)).not.toContain(FAKE_ACCESS_TOKEN);
  });
});
