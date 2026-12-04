/**
 * RNF22: apaga todos os dados de um usuário (posts, conexão com o LinkedIn e conta).
 * A lógica fica aqui, separada do script, para ser testada com um banco falso.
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
};

export type DeleteSummary = {
  found: boolean;
  posts: number;
  linkedinConnections: number;
};

async function findUser(db: DeleteDb, email: string) {
  return db.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true },
  });
}

/** O que seria apagado, sem apagar nada. */
export async function previewUserData(db: DeleteDb, email: string): Promise<DeleteSummary> {
  const user = await findUser(db, email);
  if (!user) return { found: false, posts: 0, linkedinConnections: 0 };

  const where = { userId: user.id };
  const [posts, linkedinConnections] = await Promise.all([
    db.post.count({ where }),
    db.linkedInAccount.count({ where }),
  ]);
  return { found: true, posts, linkedinConnections };
}

/**
 * Apaga posts, conexão e conta. O schema já apaga em cascata a partir do usuário;
 * os deletes explícitos deixam a exclusão garantida mesmo se o schema mudar.
 * `transaction` recebe um client transacional (no script, `prisma.$transaction`).
 */
export async function deleteUserData(
  transaction: <T>(work: (tx: DeleteDb) => Promise<T>) => Promise<T>,
  email: string,
): Promise<DeleteSummary> {
  return transaction(async (tx) => {
    const user = await findUser(tx, email);
    if (!user) return { found: false, posts: 0, linkedinConnections: 0 };

    const where = { userId: user.id };
    const posts = await tx.post.deleteMany({ where });
    const connections = await tx.linkedInAccount.deleteMany({ where });
    await tx.user.delete({ where: { id: user.id } });

    return { found: true, posts: posts.count, linkedinConnections: connections.count };
  });
}
