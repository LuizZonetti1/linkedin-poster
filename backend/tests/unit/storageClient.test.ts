import { beforeEach, describe, expect, it, vi } from 'vitest';
import { StorageError, storageClient } from '../../src/lib/storageClient';
import { testEnv } from '../helpers/testEnv';

const BUCKET_URL = 'https://projeto-teste.supabase.co/storage/v1/object/scheduled-media';

type Call = { url: string; method: string; headers: Headers; body: RequestInit['body'] };

let calls: Call[];
let respond: () => Response | Promise<Response>;

beforeEach(() => {
  calls = [];
  respond = () => new Response(JSON.stringify({ Key: 'ok' }), { status: 200 });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
      calls.push({
        url: input.toString(),
        method: init.method ?? 'GET',
        headers: new Headers(init.headers),
        body: init.body,
      });
      return respond();
    }),
  );
});

describe('storageClient (RF19, RNF25)', () => {
  it('guarda o arquivo no bucket com a chave secreta, sem sobrescrever', async () => {
    const bytes = new Uint8Array([1, 2, 3]);

    await storageClient.upload('u1/p1/0', bytes, 'image/png');

    const [call] = calls;
    expect(call?.method).toBe('POST');
    expect(call?.url).toBe(`${BUCKET_URL}/u1/p1/0`);
    expect(call?.headers.get('apikey')).toBe(testEnv.SUPABASE_SECRET_KEY);
    expect(call?.headers.get('authorization')).toBe(`Bearer ${testEnv.SUPABASE_SECRET_KEY}`);
    expect(call?.headers.get('content-type')).toBe('image/png');
    expect(call?.headers.get('x-upsert')).toBe('false');
    expect(call?.body).toBe(bytes);
  });

  it('lê o arquivo do bucket privado como Buffer', async () => {
    respond = () => new Response(new Uint8Array([9, 8, 7]), { status: 200 });

    const file = await storageClient.download('u1/p1/1');

    expect(calls[0]?.method).toBe('GET');
    expect(calls[0]?.url).toBe(`${BUCKET_URL}/u1/p1/1`);
    expect(calls[0]?.headers.get('apikey')).toBe(testEnv.SUPABASE_SECRET_KEY);
    expect(Buffer.isBuffer(file)).toBe(true);
    expect([...file]).toEqual([9, 8, 7]);
  });

  it('apaga vários arquivos numa chamada só', async () => {
    await storageClient.remove(['u1/p1/0', 'u1/p1/1']);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe('DELETE');
    expect(calls[0]?.url).toBe(BUCKET_URL);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ prefixes: ['u1/p1/0', 'u1/p1/1'] });
  });

  it('não chama o Storage para apagar uma lista vazia', async () => {
    await storageClient.remove([]);

    expect(calls).toHaveLength(0);
  });

  it('transforma erro HTTP em StorageError com operação, status e mensagem', async () => {
    respond = () =>
      new Response(JSON.stringify({ statusCode: '413', message: 'Payload too large' }), {
        status: 413,
      });

    const error = await storageClient
      .upload('u1/p1/0', new Uint8Array([1]), 'video/mp4')
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({
      operation: 'storage.upload',
      status: 413,
      message: 'Payload too large',
    });
  });

  it('transforma falha de rede em StorageError com status 0, sem vazar a chave', async () => {
    respond = () => {
      throw new TypeError('fetch failed');
    };

    const error = await storageClient.download('u1/p1/0').catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(StorageError);
    expect(error).toMatchObject({ operation: 'storage.download', status: 0 });
    expect((error as Error).message).not.toContain(testEnv.SUPABASE_SECRET_KEY);
  });
});
