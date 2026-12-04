import { beforeEach, describe, expect, it } from 'vitest';
import { type DeleteDb, deleteUserData, previewUserData } from '../../prisma/deleteUserData';

type Row = { id: string; userId: string };

/** Banco mínimo em memória com dois usuários, para conferir que só um é apagado. */
function createDb() {
  const users = [
    { id: 'u1', email: 'eu@exemplo.com' },
    { id: 'u2', email: 'outra@exemplo.com' },
  ];
  const posts: Row[] = [
    { id: 'p1', userId: 'u1' },
    { id: 'p2', userId: 'u1' },
    { id: 'p3', userId: 'u2' },
  ];
  const accounts: Row[] = [{ id: 'a1', userId: 'u1' }];

  const table = (rows: Row[]) => ({
    async count({ where }: { where: { userId: string } }) {
      return rows.filter((row) => row.userId === where.userId).length;
    },
    async deleteMany({ where }: { where: { userId: string } }) {
      const before = rows.length;
      for (let i = rows.length - 1; i >= 0; i--) {
        if (rows[i]?.userId === where.userId) rows.splice(i, 1);
      }
      return { count: before - rows.length };
    },
  });

  const db: DeleteDb = {
    user: {
      async findUnique({ where }) {
        const user = users.find((item) => item.email === where.email);
        return user ? { id: user.id } : null;
      },
      async delete({ where }) {
        const index = users.findIndex((item) => item.id === where.id);
        if (index < 0) throw new Error('não encontrado');
        return users.splice(index, 1)[0];
      },
    },
    post: table(posts),
    linkedInAccount: table(accounts),
  };

  const transaction = <T>(work: (tx: DeleteDb) => Promise<T>) => work(db);
  return { db, transaction, users, posts, accounts };
}

describe('exclusão de dados do usuário (RNF22)', () => {
  let state: ReturnType<typeof createDb>;

  beforeEach(() => {
    state = createDb();
  });

  it('mostra o que seria apagado sem apagar nada', async () => {
    const summary = await previewUserData(state.db, 'eu@exemplo.com');

    expect(summary).toEqual({ found: true, posts: 2, linkedinConnections: 1 });
    expect(state.users).toHaveLength(2);
    expect(state.posts).toHaveLength(3);
  });

  it('apaga posts, conexão e conta só do usuário informado', async () => {
    const summary = await deleteUserData(state.transaction, ' Eu@Exemplo.com ');

    expect(summary).toEqual({ found: true, posts: 2, linkedinConnections: 1 });
    expect(state.users.map((user) => user.id)).toEqual(['u2']);
    expect(state.posts.map((post) => post.id)).toEqual(['p3']);
    expect(state.accounts).toHaveLength(0);
  });

  it('não faz nada se o e-mail não existe', async () => {
    const summary = await deleteUserData(state.transaction, 'ninguem@exemplo.com');

    expect(summary).toEqual({ found: false, posts: 0, linkedinConnections: 0 });
    expect(state.users).toHaveLength(2);
    expect(await previewUserData(state.db, 'ninguem@exemplo.com')).toEqual(summary);
  });
});
