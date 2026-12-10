import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type DeleteDb,
  deleteUserData,
  previewUserData,
  type RemoveFiles,
} from '../../prisma/deleteUserData';

type Row = { id: string; userId: string; storageKey?: string };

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
  const media: Row[] = [
    { id: 'm1', userId: 'u1', storageKey: 'u1/p1/0' },
    { id: 'm2', userId: 'u1', storageKey: 'u1/p1/1' },
    { id: 'm3', userId: 'u2', storageKey: 'u2/p3/0' },
  ];

  const table = (rows: Row[]) => ({
    async count({ where }: { where: { userId: string } }) {
      return rows.filter((row) => row.userId === where.userId).length;
    },
    async findMany({ where }: { where: { userId: string } }) {
      return rows
        .filter((row) => row.userId === where.userId)
        .map((row) => ({ storageKey: row.storageKey ?? '' }));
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
    postMedia: table(media),
  };

  const transaction = <T>(work: (tx: DeleteDb) => Promise<T>) => work(db);
  const removeFiles = vi.fn<RemoveFiles>(async () => {});
  return { db, transaction, removeFiles, users, posts, accounts, media };
}

describe('exclusão de dados do usuário (RNF22)', () => {
  let state: ReturnType<typeof createDb>;

  beforeEach(() => {
    state = createDb();
  });

  it('mostra o que seria apagado sem apagar nada', async () => {
    const summary = await previewUserData(state.db, 'eu@exemplo.com');

    expect(summary).toEqual({ found: true, posts: 2, linkedinConnections: 1, storedFiles: 2 });
    expect(state.users).toHaveLength(2);
    expect(state.posts).toHaveLength(3);
    expect(state.media).toHaveLength(3);
  });

  it('apaga arquivos guardados, posts, conexão e conta só do usuário informado', async () => {
    const summary = await deleteUserData(state.transaction, ' Eu@Exemplo.com ', state.removeFiles);

    expect(summary).toEqual({ found: true, posts: 2, linkedinConnections: 1, storedFiles: 2 });
    expect(state.removeFiles).toHaveBeenCalledWith(['u1/p1/0', 'u1/p1/1']);
    expect(state.media.map((item) => item.id)).toEqual(['m3']);
    expect(state.users.map((user) => user.id)).toEqual(['u2']);
    expect(state.posts.map((post) => post.id)).toEqual(['p3']);
    expect(state.accounts).toHaveLength(0);
  });

  it('não apaga nada do banco se o Storage falhar', async () => {
    state.removeFiles.mockRejectedValueOnce(new Error('Storage fora do ar'));

    await expect(
      deleteUserData(state.transaction, 'eu@exemplo.com', state.removeFiles),
    ).rejects.toThrow('Storage fora do ar');

    expect(state.users).toHaveLength(2);
    expect(state.posts).toHaveLength(3);
    expect(state.media).toHaveLength(3);
  });

  it('não chama o Storage se o usuário não tem arquivos guardados', async () => {
    const summary = await deleteUserData(state.transaction, 'outra@exemplo.com', state.removeFiles);

    expect(state.removeFiles).toHaveBeenCalledWith(['u2/p3/0']);
    expect(summary.storedFiles).toBe(1);

    state.removeFiles.mockClear();
    state.users.push({ id: 'u3', email: 'sem-arquivos@exemplo.com' });
    await deleteUserData(state.transaction, 'sem-arquivos@exemplo.com', state.removeFiles);
    expect(state.removeFiles).not.toHaveBeenCalled();
  });

  it('não faz nada se o e-mail não existe', async () => {
    const summary = await deleteUserData(
      state.transaction,
      'ninguem@exemplo.com',
      state.removeFiles,
    );

    expect(summary).toEqual({ found: false, posts: 0, linkedinConnections: 0, storedFiles: 0 });
    expect(state.users).toHaveLength(2);
    expect(state.removeFiles).not.toHaveBeenCalled();
    expect(await previewUserData(state.db, 'ninguem@exemplo.com')).toEqual(summary);
  });
});
