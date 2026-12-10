import { randomUUID } from 'node:crypto';

/**
 * PrismaClient em memória para os testes. Implementa só o subconjunto usado pelos
 * services: filtros por igualdade e operadores simples, select, orderBy e take.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type Select = Record<string, boolean>;
type OrderBy = Record<string, 'asc' | 'desc'>;

type FindArgs = { where?: Where; select?: Select; orderBy?: OrderBy | OrderBy[]; take?: number };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === 'object' && value !== null && !(value instanceof Date) && !Array.isArray(value)
  );
}

function toComparable(value: unknown) {
  return value instanceof Date ? value.getTime() : value;
}

function sameValue(a: unknown, b: unknown) {
  return toComparable(a) === toComparable(b);
}

function compare(a: unknown, b: unknown) {
  const x = toComparable(a) as number | string;
  const y = toComparable(b) as number | string;
  if (x < y) return -1;
  if (x > y) return 1;
  return 0;
}

function matchesCondition(value: unknown, condition: unknown): boolean {
  if (!isPlainObject(condition)) return sameValue(value, condition);

  return Object.entries(condition).every(([operator, expected]) => {
    switch (operator) {
      case 'equals':
        return sameValue(value, expected);
      case 'not':
        return !matchesCondition(value, expected);
      case 'in':
        return (expected as unknown[]).some((item) => sameValue(value, item));
      case 'notIn':
        return !(expected as unknown[]).some((item) => sameValue(value, item));
      case 'lt':
        return value != null && compare(value, expected) < 0;
      case 'lte':
        return value != null && compare(value, expected) <= 0;
      case 'gt':
        return value != null && compare(value, expected) > 0;
      case 'gte':
        return value != null && compare(value, expected) >= 0;
      default:
        throw new Error(`fakePrisma: operador não suportado: ${operator}`);
    }
  });
}

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (key === 'AND') return (condition as Where[]).every((item) => matches(row, item));
    if (key === 'OR') return (condition as Where[]).some((item) => matches(row, item));
    if (key === 'NOT') return !matches(row, condition as Where);
    return matchesCondition(row[key], condition);
  });
}

function pick(row: Row, select?: Select): Row {
  const copy = structuredClone(row);
  if (!select) return copy;
  return Object.fromEntries(
    Object.entries(select)
      .filter(([, include]) => include)
      .map(([key]) => [key, copy[key]]),
  );
}

function sortRows(rows: Row[], orderBy?: OrderBy | OrderBy[]) {
  if (!orderBy) return rows;
  const orders = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const order of orders) {
      for (const [key, direction] of Object.entries(order)) {
        const result = compare(a[key], b[key]);
        if (result !== 0) return direction === 'asc' ? result : -result;
      }
    }
    return 0;
  });
}

class PrismaLikeError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'PrismaClientKnownRequestError';
    this.code = code;
  }
}

/** Índice único parcial: `fields` únicos só entre as linhas que passam em `where`. */
type PartialUnique = { name: string; fields: string[]; where: Where };

type ModelOptions = {
  defaults: () => Row;
  unique?: string[];
  partialUnique?: PartialUnique[];
  hasUpdatedAt?: boolean;
  /** Efeito das chaves estrangeiras de outras tabelas (ex.: onDelete SetNull). */
  afterDelete?: (deleted: Row[]) => void;
};

export class FakeModel {
  rows: Row[] = [];

  constructor(
    private readonly name: string,
    private readonly options: ModelOptions,
  ) {}

  private filter(where?: Where) {
    return this.rows.filter((row) => matches(row, where));
  }

  private assertUnique(candidate: Row, ignore?: Row) {
    for (const field of this.options.unique ?? []) {
      if (this.rows.some((row) => row !== ignore && sameValue(row[field], candidate[field]))) {
        throw new PrismaLikeError('P2002', `${this.name}.${field} duplicado`);
      }
    }
    for (const index of this.options.partialUnique ?? []) {
      if (!matches(candidate, index.where)) continue;
      const clash = this.rows.some(
        (row) =>
          row !== ignore &&
          matches(row, index.where) &&
          index.fields.every((field) => sameValue(row[field], candidate[field])),
      );
      if (clash) throw new PrismaLikeError('P2002', `${index.name} violado`);
    }
  }

  async findUnique({ where, select }: { where: Where; select?: Select }) {
    const row = this.filter(where)[0];
    return row ? pick(row, select) : null;
  }

  async findFirst(args: FindArgs = {}) {
    const row = sortRows(this.filter(args.where), args.orderBy)[0];
    return row ? pick(row, args.select) : null;
  }

  async findMany(args: FindArgs = {}) {
    const rows = sortRows(this.filter(args.where), args.orderBy);
    return rows.slice(0, args.take ?? rows.length).map((row) => pick(row, args.select));
  }

  async count({ where }: { where?: Where } = {}) {
    return this.filter(where).length;
  }

  async create({ data, select }: { data: Row; select?: Select }) {
    const row = { ...this.options.defaults(), ...structuredClone(data) };
    this.assertUnique(row);
    this.rows.push(row);
    return pick(row, select);
  }

  async createMany({ data }: { data: Row[] }) {
    for (const item of data) await this.create({ data: item });
    return { count: data.length };
  }

  private applyUpdate(row: Row, data: Row) {
    const next = { ...row, ...structuredClone(data) };
    if (this.options.hasUpdatedAt && !('updatedAt' in data)) next.updatedAt = new Date();
    this.assertUnique(next, row);
    Object.assign(row, next);
  }

  async update({ where, data, select }: { where: Where; data: Row; select?: Select }) {
    const row = this.filter(where)[0];
    if (!row) throw new PrismaLikeError('P2025', `${this.name} não encontrado`);
    this.applyUpdate(row, data);
    return pick(row, select);
  }

  async updateMany({ where, data }: { where?: Where; data: Row }) {
    const rows = this.filter(where);
    for (const row of rows) this.applyUpdate(row, data);
    return { count: rows.length };
  }

  async upsert({
    where,
    create,
    update,
    select,
  }: {
    where: Where;
    create: Row;
    update: Row;
    select?: Select;
  }) {
    const exists = this.filter(where).length > 0;
    return exists
      ? this.update({ where, data: update, select })
      : this.create({ data: create, select });
  }

  async deleteMany({ where }: { where?: Where } = {}) {
    const deleted = this.rows.filter((row) => matches(row, where));
    this.rows = this.rows.filter((row) => !matches(row, where));
    this.options.afterDelete?.(deleted);
    return { count: deleted.length };
  }
}

export function createFakePrisma() {
  const user = new FakeModel('User', {
    defaults: () => ({ id: randomUUID(), createdAt: new Date() }),
    unique: ['email'],
  });
  const linkedInAccount = new FakeModel('LinkedInAccount', {
    defaults: () => ({ id: randomUUID(), updatedAt: new Date() }),
    unique: ['userId'],
    hasUpdatedAt: true,
  });
  const post = new FakeModel('Post', {
    defaults: () => ({
      id: randomUUID(),
      mediaType: null,
      mediaCount: 0,
      linkUrl: null,
      visibility: 'PUBLIC',
      status: 'PUBLISHING',
      linkedinPostUrn: null,
      error: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      publishedAt: null,
      scheduledAt: null,
    }),
    // Espelha a migration 20261204090000_um_post_publicando_por_usuario (RN07)
    partialUnique: [
      { name: 'Post_userId_publishing_key', fields: ['userId'], where: { status: 'PUBLISHING' } },
    ],
    hasUpdatedAt: true,
    // PostMedia.postId: onDelete SetNull (o arquivo fica até a limpeza, RN18)
    afterDelete(deleted) {
      const ids = new Set(deleted.map((row) => row.id));
      for (const media of postMedia.rows) {
        if (ids.has(media.postId)) media.postId = null;
      }
    },
  });
  const postMedia = new FakeModel('PostMedia', {
    defaults: () => ({ id: randomUUID(), deleteAfter: null, createdAt: new Date() }),
    unique: ['storageKey'],
  });

  const models = { user, linkedInAccount, post, postMedia };

  return {
    ...models,
    reset() {
      for (const model of Object.values(models)) model.rows = [];
    },
    /**
     * Transação interativa sem rollback: os services fazem a checagem que pode
     * falhar antes de qualquer escrita, então o resultado é o mesmo do banco real.
     */
    async $transaction<T>(work: (tx: typeof models) => Promise<T>): Promise<T> {
      return work(models);
    },
    async $disconnect() {},
  };
}

export type FakePrisma = ReturnType<typeof createFakePrisma>;
