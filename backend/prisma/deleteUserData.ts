/**
 * RNF22: apaga todos os dados de um usuário (arquivos guardados, posts, conexão
 * com o LinkedIn e conta). A lógica fica aqui, separada do script, para ser
 * testada com um banco falso.
 */

type CountArgs = { where: { userId: string } };

/** Subconjunto do PrismaClient usado na exclusão. */
export type DeleteDb = {
  user: {
    findUnique(args: {
      where: { email: string };
      select: { id: true };
    }): Promise<{ id: string } | null>;
    delete(args: { where: { id: string } }): Promise<unknown>;
  };
  post: {
    count(args: CountArgs): Promise<number>;
    deleteMany(args: CountArgs): Promise<{ count: number }>;
  };
  linkedInAccount: {
    count(args: CountArgs): Promise<number>;
    deleteMany(args: CountArgs): Promise<{ count: number }>;
  };
  postMedia: {
    findMany(args: CountArgs & { select: { storageKey: true } }): Promise<{ storageKey: string }[]>;
    deleteMany(args: CountArgs): Promise<{ count: number }>;
  };
};

/** Apaga arquivos do bucket do Supabase Storage (no script, `storageClient.remove`). */
export type RemoveFiles = (keys: string[]) => Promise<void>;

export type DeleteSummary = {
  found: boolean;
  posts: number;
  linkedinConnections: number;
  storedFiles: number;
};

const NOT_FOUND: DeleteSummary = {
  found: false,
  posts: 0,
  linkedinConnections: 0,
  storedFiles: 0,
};

async function findUser(db: DeleteDb, email: string) {
  return db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true },
  });
}

async function storedKeys(db: DeleteDb, userId: string) {
  const media = await db.postMedia.findMany({
    where: { userId },
    select: { storageKey: true },
  });
  return media.map((item) => item.storageKey);
}

/** O que seria apagado, sem apagar nada. */
export async function previewUserData(db: DeleteDb, email: string): Promise<DeleteSummary> {
  const user = await findUser(db, email);
  if (!user) return NOT_FOUND;

  const where = { userId: user.id };
  const [posts, linkedinConnections, keys] = await Promise.all([
    db.post.count({ where }),
    db.linkedInAccount.count({ where }),
    storedKeys(db, user.id),
  ]);
  return { found: true, posts, linkedinConnections, storedFiles: keys.length };
}

/**
 * Apaga os arquivos do bucket e depois posts, conexão e conta. Os arquivos vão
 * primeiro: se o Storage falhar, nada é apagado do banco e dá para rodar de novo
 * (apagar um arquivo que já não existe não é erro). O schema já apaga em cascata
 * a partir do usuário; os deletes explícitos deixam a exclusão garantida mesmo se
 * o schema mudar. `transaction` recebe um client transacional (no script,
 * `prisma.$transaction`).
 */
export async function deleteUserData(
  transaction: <T>(work: (tx: DeleteDb) => Promise<T>) => Promise<T>,
  email: string,
  removeFiles: RemoveFiles,
): Promise<DeleteSummary> {
  return transaction(async (tx) => {
    const user = await findUser(tx, email);
    if (!user) return NOT_FOUND;

    const keys = await storedKeys(tx, user.id);
    if (keys.length > 0) await removeFiles(keys);

    const where = { userId: user.id };
    const media = await tx.postMedia.deleteMany({ where });
    const posts = await tx.post.deleteMany({ where });
    const connections = await tx.linkedInAccount.deleteMany({ where });
    await tx.user.delete({ where: { id: user.id } });

    return {
      found: true,
      posts: posts.count,
      linkedinConnections: connections.count,
      storedFiles: media.count,
    };
  });
}
