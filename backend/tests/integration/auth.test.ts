import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app';
import { signOAuthState } from '../../src/lib/jwt';
import { comparePassword } from '../../src/lib/password';
import { authService } from '../../src/services/authService';
import { authHeader, createUser, DEFAULT_EMAIL, DEFAULT_PASSWORD, db } from '../helpers/db';
import { testEnv } from '../helpers/testEnv';

describe('POST /auth/login (UC01)', () => {
  it('devolve o JWT e o usuário, sem o hash da senha', async () => {
    const user = await createUser();

    const response = await request(app)
      .post('/auth/login')
      .send({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.user).toEqual({ id: user.id, email: DEFAULT_EMAIL });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
    expect(typeof response.body.token).toBe('string');
  });

  it('emite um JWT que vale 7 dias (RN09)', async () => {
    const user = await createUser();

    const response = await request(app)
      .post('/auth/login')
      .send({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD });

    const payload = jwt.decode(response.body.token) as jwt.JwtPayload;
    expect(payload.sub).toBe(user.id);
    expect((payload.exp ?? 0) - (payload.iat ?? 0)).toBe(7 * 24 * 60 * 60);
  });

  it('aceita o e-mail com maiúsculas e espaços', async () => {
    await createUser();

    const response = await request(app)
      .post('/auth/login')
      .send({ email: '  Luiz@Exemplo.COM ', password: DEFAULT_PASSWORD });

    expect(response.status).toBe(200);
  });

  it('recusa senha errada sem dizer qual campo está errado (E1)', async () => {
    await createUser();

    const response = await request(app)
      .post('/auth/login')
      .send({ email: DEFAULT_EMAIL, password: 'senha-errada' });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' },
    });
  });

  it('responde igual para e-mail inexistente (não revela quem está cadastrado)', async () => {
    await createUser();

    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'ninguem@exemplo.com', password: DEFAULT_PASSWORD });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('recusa e-mail mal formatado e senha vazia com os campos indicados (E2)', async () => {
    const response = await request(app)
      .post('/auth/login')
      .send({ email: 'nao-e-email', password: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.fields).toEqual({
      email: 'Informe um e-mail válido.',
      password: 'Informe a senha.',
    });
  });

  it('não existe rota de cadastro (RN01)', async () => {
    const response = await request(app)
      .post('/auth/register')
      .send({ email: 'novo@exemplo.com', password: '12345678' });

    expect(response.status).toBe(404);
  });
});

describe('GET /auth/me', () => {
  it('exige token (RNF03)', async () => {
    const response = await request(app).get('/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('recusa token assinado com outro segredo', async () => {
    const user = await createUser();
    const forged = jwt.sign({ typ: 'session' }, 'outro-segredo-qualquer-com-32-caracteres!', {
      subject: user.id,
    });

    const response = await request(app).get('/auth/me').set('Authorization', `Bearer ${forged}`);

    expect(response.status).toBe(401);
  });

  it('avisa quando a sessão expirou (UC01 A1)', async () => {
    const user = await createUser();
    const expired = jwt.sign(
      { typ: 'session', exp: Math.floor(Date.now() / 1000) - 60 },
      testEnv.JWT_SECRET,
      { subject: user.id },
    );

    const response = await request(app).get('/auth/me').set('Authorization', `Bearer ${expired}`);

    expect(response.status).toBe(401);
    expect(response.body.error).toEqual({
      code: 'SESSION_EXPIRED',
      message: 'Sua sessão expirou. Entre novamente.',
    });
  });

  it('não aceita o state do OAuth como sessão', async () => {
    const user = await createUser();

    const response = await request(app)
      .get('/auth/me')
      .set('Authorization', `Bearer ${signOAuthState(user.id)}`);

    expect(response.status).toBe(401);
  });

  it('devolve o usuário logado sem o hash da senha (RNF21)', async () => {
    const user = await createUser();

    const response = await request(app).get('/auth/me').set('Authorization', authHeader(user.id));

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ id: user.id, email: DEFAULT_EMAIL });
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });
});

describe('PATCH /auth/password (UC02, RN12)', () => {
  const NEW_PASSWORD = 'nova-senha-456';

  function changePassword(userId: string, body: Record<string, unknown>) {
    return request(app).patch('/auth/password').set('Authorization', authHeader(userId)).send(body);
  }

  it('exige token (RNF03)', async () => {
    const response = await request(app)
      .patch('/auth/password')
      .send({ currentPassword: DEFAULT_PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(401);
  });

  it('troca a senha: a nova funciona e a antiga deixa de funcionar', async () => {
    const user = await createUser();

    const response = await changePassword(user.id, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(204);
    const oldLogin = await request(app)
      .post('/auth/login')
      .send({ email: DEFAULT_EMAIL, password: DEFAULT_PASSWORD });
    const newLogin = await request(app)
      .post('/auth/login')
      .send({ email: DEFAULT_EMAIL, password: NEW_PASSWORD });
    expect(oldLogin.status).toBe(401);
    expect(newLogin.status).toBe(200);
  });

  it('recusa a senha atual incorreta com 400, para não derrubar a sessão (E1)', async () => {
    const user = await createUser();

    const response = await changePassword(user.id, {
      currentPassword: 'senha-errada',
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    expect(response.body.error.fields).toHaveProperty('currentPassword');
  });

  it('recusa nova senha com menos de 8 caracteres (E2)', async () => {
    const user = await createUser();

    const response = await changePassword(user.id, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: 'curta',
      confirmPassword: 'curta',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.newPassword).toMatch(/8 caracteres/);
  });

  it('recusa nova senha igual à atual (E2)', async () => {
    const user = await createUser();

    const response = await changePassword(user.id, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: DEFAULT_PASSWORD,
      confirmPassword: DEFAULT_PASSWORD,
    });

    expect(response.status).toBe(400);
    expect(response.body.error.fields.newPassword).toMatch(/diferente da atual/);
  });

  it('recusa confirmação diferente (E2)', async () => {
    const user = await createUser();

    const response = await changePassword(user.id, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: 'outra-coisa-789',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.fields).toHaveProperty('confirmPassword');
  });

  it('grava a nova senha como hash bcrypt (RNF01)', async () => {
    const user = await createUser();

    await changePassword(user.id, {
      currentPassword: DEFAULT_PASSWORD,
      newPassword: NEW_PASSWORD,
      confirmPassword: NEW_PASSWORD,
    });

    const stored = (await db.user.findUnique({ where: { id: user.id } })) as {
      passwordHash: string;
    };
    expect(stored.passwordHash).not.toBe(NEW_PASSWORD);
    expect(await comparePassword(NEW_PASSWORD, stored.passwordHash)).toBe(true);
  });
});

describe('errorHandler', () => {
  it('responde 400 INVALID_JSON para JSON malformado', async () => {
    const response = await request(app)
      .post('/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('responde 404 NOT_FOUND para rota inexistente', async () => {
    const response = await request(app).get('/nao-existe');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('responde 500 genérico sem vazar a mensagem do erro interno', async () => {
    const user = await createUser();
    vi.spyOn(authService, 'getProfile').mockRejectedValueOnce(
      new Error('detalhe interno sigiloso'),
    );

    const response = await request(app).get('/auth/me').set('Authorization', authHeader(user.id));

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(response.body)).not.toContain('sigiloso');
  });
});
