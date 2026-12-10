import { vi } from 'vitest';
import { StorageError, storageClient } from '../../src/lib/storageClient';

/**
 * Supabase Storage simulado: um bucket em memória no lugar do storageClient. O
 * HTTP do cliente é testado à parte (tests/unit/storageClient.test.ts); aqui
 * interessa o que o service guarda, lê e apaga.
 */

type Operation = 'upload' | 'download' | 'remove';

type StoredFile = { bytes: Buffer; contentType: string };

export function createFakeStorage() {
  const files = new Map<string, StoredFile>();
  const calls: { operation: Operation; keys: string[] }[] = [];
  const failures = new Map<Operation, { skip: number; remaining: number }>();

  /** Lança se a operação estiver programada para falhar nesta chamada. */
  function maybeFail(operation: Operation) {
    const planned = failures.get(operation);
    if (!planned) return;
    if (planned.skip > 0) {
      planned.skip -= 1;
      return;
    }
    if (planned.remaining > 0) {
      planned.remaining -= 1;
      throw new StorageError(`storage.${operation}`, 503, 'Erro simulado');
    }
  }

  return {
    files,
    calls,
    install() {
      vi.spyOn(storageClient, 'upload').mockImplementation(async (key, file, contentType) => {
        calls.push({ operation: 'upload', keys: [key] });
        maybeFail('upload');
        if (files.has(key))
          throw new StorageError('storage.upload', 409, 'The resource already exists');
        files.set(key, { bytes: Buffer.from(file), contentType });
      });
      vi.spyOn(storageClient, 'download').mockImplementation(async (key) => {
        calls.push({ operation: 'download', keys: [key] });
        maybeFail('download');
        const stored = files.get(key);
        if (!stored) throw new StorageError('storage.download', 404, 'Object not found');
        return Buffer.from(stored.bytes);
      });
      vi.spyOn(storageClient, 'remove').mockImplementation(async (keys) => {
        if (keys.length === 0) return;
        calls.push({ operation: 'remove', keys });
        maybeFail('remove');
        for (const key of keys) files.delete(key);
      });
    },
    callsTo(operation: Operation) {
      return calls.filter((call) => call.operation === operation);
    },
    /** Faz a operação falhar nas próximas `times` chamadas, depois de `skip` que dão certo. */
    fail(operation: Operation, { times = Number.POSITIVE_INFINITY, skip = 0 } = {}) {
      failures.set(operation, { skip, remaining: times });
    },
  };
}

export type FakeStorage = ReturnType<typeof createFakeStorage>;
