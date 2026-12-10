import { env } from '../config/env';
import { logger } from './logger';

/**
 * Única porta de saída para o Supabase Storage (RF19). Guarda a mídia dos posts
 * agendados num bucket privado (RNF25) até a publicação. Usa o fetch nativo e a
 * chave secreta, que nunca aparece em log nem em resposta (RNF02, RNF21).
 * Cada chamada é registrada com operação, status e duração, nunca com o conteúdo
 * do arquivo (RNF19).
 */

const UPLOAD_TIMEOUT_MS = 120_000;
const JSON_TIMEOUT_MS = 15_000;
const MAX_ERROR_MESSAGE_LENGTH = 300;

export class StorageError extends Error {
  readonly operation: string;
  /** Status HTTP devolvido pelo Storage; 0 quando ele não respondeu. */
  readonly status: number;

  constructor(operation: string, status: number, message: string) {
    super(message);
    this.name = 'StorageError';
    this.operation = operation;
    this.status = status;
  }
}

type SendOptions = {
  operation: string;
  method: 'GET' | 'POST' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: RequestInit['body'];
  timeoutMs?: number;
  logData?: Record<string, unknown>;
};

function objectUrl(key?: string) {
  const base = `${env.SUPABASE_URL.replace(/\/+$/, '')}/storage/v1/object/${env.SUPABASE_STORAGE_BUCKET}`;
  if (!key) return base;
  return `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

/** O supabase-js manda a chave nos dois headers; a chave nova (sb_secret_) e a antiga aceitam. */
function authHeaders(extra: Record<string, string> = {}) {
  return {
    apikey: env.SUPABASE_SECRET_KEY,
    Authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`,
    ...extra,
  };
}

async function readErrorMessage(response: Response) {
  try {
    const body = (await response.json()) as Record<string, unknown>;
    const message = body.message ?? body.error;
    if (typeof message === 'string' && message.length > 0) {
      return message.slice(0, MAX_ERROR_MESSAGE_LENGTH);
    }
  } catch {
    // corpo vazio ou não JSON
  }
  return `HTTP ${response.status}`;
}

async function send({
  operation,
  method,
  url,
  headers,
  body,
  timeoutMs = JSON_TIMEOUT_MS,
  logData = {},
}: SendOptions) {
  const startedAt = performance.now();
  const durationMs = () => Math.round(performance.now() - startedAt);

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    logger.error('Chamada ao Storage sem resposta', {
      operation,
      method,
      ...logData,
      durationMs: durationMs(),
      error: error instanceof Error ? error.name : 'unknown',
    });
    throw new StorageError(operation, 0, 'O Storage não respondeu.');
  }

  const log = response.ok ? logger.info : logger.warn;
  log('Chamada ao Storage', {
    operation,
    method,
    ...logData,
    status: response.status,
    durationMs: durationMs(),
  });

  if (!response.ok) {
    throw new StorageError(operation, response.status, await readErrorMessage(response));
  }
  return response;
}

export const storageClient = {
  /** Guarda um arquivo no bucket. Não sobrescreve: a chave já existir é um erro. */
  async upload(key: string, file: Uint8Array, contentType: string) {
    await send({
      operation: 'storage.upload',
      method: 'POST',
      url: objectUrl(key),
      headers: authHeaders({ 'Content-Type': contentType, 'x-upsert': 'false' }),
      body: file,
      timeoutMs: UPLOAD_TIMEOUT_MS,
      logData: { key, bytes: file.byteLength },
    });
  },

  /** Lê um arquivo do bucket privado. */
  async download(key: string) {
    const response = await send({
      operation: 'storage.download',
      method: 'GET',
      url: objectUrl(key),
      headers: authHeaders(),
      timeoutMs: UPLOAD_TIMEOUT_MS,
      logData: { key },
    });
    return Buffer.from(await response.arrayBuffer());
  },

  /** Apaga vários arquivos numa chamada. Chave que não existe não é erro. */
  async remove(keys: string[]) {
    if (keys.length === 0) return;
    await send({
      operation: 'storage.remove',
      method: 'DELETE',
      url: objectUrl(),
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ prefixes: keys }),
      logData: { files: keys.length },
    });
  },
};
