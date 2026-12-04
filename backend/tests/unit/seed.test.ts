import bcrypt from 'bcryptjs';
import { describe, expect, it } from 'vitest';
import { type SeedDb, seedEnvSchema, seedUser } from '../../prisma/seedUser';

function createFakeDb() {
  const users: { id: string; email: string; passwordHash: string }[] = [];
  const db: SeedDb = {
    user: {
      async findFirst() {
        const user = users[0];
        return user ? { id: user.id, email: user.email } : null;
      },
      async create({ data }) {
        const user = { id: `user-${users.length + 1}`, ...data };
        users.push(user);
        return { id: user.id, email: user.email };
      },
    },
  };
  return { db, users };
}

describe('seedUser (RN01)', () => {
  it('cria o usuário com a senha como hash bcrypt de custo >= 10 (RNF01)', async () => {
    const { db, users } = createFakeDb();

    const result = await seedUser(db, { email: 'Luiz@Exemplo.com ', password: 'senha-segura' });

    expect(result).toBe('created');
    expect(users).toHaveLength(1);
    expect(users[0]?.email).toBe('luiz@exemplo.com');
    expect(users[0]?.passwordHash).not.toBe('senha-segura');
    expect(bcrypt.getRounds(users[0]?.passwordHash ?? '')).toBeGreaterThanOrEqual(10);
    expect(await bcrypt.compare('senha-segura', users[0]?.passwordHash ?? '')).toBe(true);
  });

  it('não duplica nem sobrescreve a senha ao rodar de novo', async () => {
    const { db, users } = createFakeDb();
    await seedUser(db, { email: 'luiz@exemplo.com', password: 'senha-segura' });
    const originalHash = users[0]?.passwordHash;

    const result = await seedUser(db, { email: 'luiz@exemplo.com', password: 'outra-senha' });

    expect(result).toBe('already-exists');
    expect(users).toHaveLength(1);
    expect(users[0]?.passwordHash).toBe(originalHash);
  });

  it('recusa criar um segundo usuário com outro e-mail', async () => {
    const { db, users } = createFakeDb();
    await seedUser(db, { email: 'luiz@exemplo.com', password: 'senha-segura' });

    await expect(
      seedUser(db, { email: 'outra@exemplo.com', password: 'senha-segura' }),
    ).rejects.toThrow(/único usuário/);
    expect(users).toHaveLength(1);
  });
});

describe('seedEnvSchema', () => {
  it('exige e-mail válido e senha com pelo menos 8 caracteres', () => {
    expect(seedEnvSchema.safeParse({ SEED_EMAIL: 'x', SEED_PASSWORD: '123' }).success).toBe(false);
    expect(
      seedEnvSchema.safeParse({ SEED_EMAIL: 'luiz@exemplo.com', SEED_PASSWORD: '12345678' })
        .success,
    ).toBe(true);
  });
});
