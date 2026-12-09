import { vi } from 'vitest';

/**
 * LinkedIn simulado: substitui o `fetch` global e responde como a API real
 * (OAuth, userinfo, Images, Videos, Posts). Registra cada chamada para os testes
 * conferirem headers e corpo, e permite forçar erros por operação.
 */

export const FAKE_ACCESS_TOKEN = 'token-do-linkedin-falso';
export const FAKE_SUB = 'abc123';
export const FAKE_POST_URN = 'urn:li:share:7000000000000000001';
/** Cada initializeUpload de imagem recebe um URN novo: o 1º, o 2º… do teste. */
export const fakeImageUrn = (sequence: number) => `urn:li:image:C4E10AQIMAGEM${sequence}`;
export const FAKE_IMAGE_URN = fakeImageUrn(1);
export const FAKE_VIDEO_URN = 'urn:li:video:C5505AQVIDEO';
export const SIXTY_DAYS_SECONDS = 60 * 24 * 60 * 60;
export const VIDEO_PART_SIZE = 4 * 1024 * 1024;

export type Operation =
  | 'oauth.accessToken'
  | 'userinfo'
  | 'images.initializeUpload'
  | 'images.upload'
  | 'videos.initializeUpload'
  | 'videos.uploadPart'
  | 'videos.finalizeUpload'
  | 'posts.create';

export type RecordedCall = {
  operation: Operation;
  method: string;
  url: URL;
  headers: Headers;
  body: unknown;
};

type Failure = { kind: 'http'; status: number; body: unknown } | { kind: 'network' };

function identify(method: string, url: URL): Operation {
  const action = url.searchParams.get('action');
  const path = url.pathname;

  if (url.host === 'www.linkedin.com' && path === '/oauth/v2/accessToken')
    return 'oauth.accessToken';
  if (url.host === 'api.linkedin.com' && path === '/v2/userinfo') return 'userinfo';
  if (path === '/rest/images' && action === 'initializeUpload') return 'images.initializeUpload';
  if (path.startsWith('/dms-uploads/image') && method === 'PUT') return 'images.upload';
  if (path === '/rest/videos' && action === 'initializeUpload') return 'videos.initializeUpload';
  if (path.startsWith('/dms-uploads/video') && method === 'PUT') return 'videos.uploadPart';
  if (path === '/rest/videos' && action === 'finalizeUpload') return 'videos.finalizeUpload';
  if (path === '/rest/posts' && method === 'POST') return 'posts.create';
  throw new Error(`fakeLinkedIn: chamada inesperada ${method} ${url.toString()}`);
}

function readBody(body: RequestInit['body']): unknown {
  if (body == null) return undefined;
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      return body;
    }
  }
  if (body instanceof URLSearchParams) return Object.fromEntries(body);
  if (body instanceof Uint8Array) return { bytes: body.byteLength };
  return body;
}

function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

/** `sequence` conta as chamadas a esta operação no teste, a partir de 1. */
function defaultResponse(
  operation: Operation,
  url: URL,
  body: unknown,
  sequence: number,
): Response {
  switch (operation) {
    case 'oauth.accessToken':
      return json({
        access_token: FAKE_ACCESS_TOKEN,
        expires_in: SIXTY_DAYS_SECONDS,
        scope: 'openid,profile,w_member_social',
      });
    case 'userinfo':
      return json({ sub: FAKE_SUB, name: 'Luiz' });
    case 'images.initializeUpload':
      return json({
        value: {
          uploadUrl: `https://www.linkedin.com/dms-uploads/image-${sequence}?assinatura=secreta`,
          image: fakeImageUrn(sequence),
          uploadUrlExpiresAt: Date.now() + 60_000,
        },
      });
    case 'images.upload':
      return new Response(null, { status: 201 });
    case 'videos.initializeUpload': {
      const size = (body as { initializeUploadRequest: { fileSizeBytes: number } })
        .initializeUploadRequest.fileSizeBytes;
      const parts = Math.max(1, Math.ceil(size / VIDEO_PART_SIZE));
      return json({
        value: {
          video: FAKE_VIDEO_URN,
          uploadToken: '',
          uploadUrlsExpireAt: Date.now() + 60_000,
          uploadInstructions: Array.from({ length: parts }, (_, index) => ({
            uploadUrl: `https://www.linkedin.com/dms-uploads/video-part-${index}?assinatura=secreta`,
            firstByte: index * VIDEO_PART_SIZE,
            lastByte: Math.min(size, (index + 1) * VIDEO_PART_SIZE) - 1,
          })),
        },
      });
    }
    case 'videos.uploadPart': {
      const part = url.pathname.split('-').at(-1);
      return new Response(null, { status: 200, headers: { ETag: `"etag-parte-${part}"` } });
    }
    case 'videos.finalizeUpload':
      return new Response(null, { status: 200 });
    case 'posts.create':
      return new Response(null, { status: 201, headers: { 'x-restli-id': FAKE_POST_URN } });
  }
}

export function createFakeLinkedIn() {
  const calls: RecordedCall[] = [];
  const failures = new Map<Operation, { failure: Failure; remaining: number }>();
  const latencies = new Map<Operation, number>();

  const fetchMock = vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(input instanceof Request ? input.url : input.toString());
    const method = (init.method ?? 'GET').toUpperCase();
    const operation = identify(method, url);
    const body = readBody(init.body);
    calls.push({ operation, method, url, headers: new Headers(init.headers), body });
    const sequence = calls.filter((call) => call.operation === operation).length;

    const latency = latencies.get(operation);
    if (latency) await new Promise((resolve) => setTimeout(resolve, latency));

    const planned = failures.get(operation);
    if (planned && planned.remaining > 0) {
      planned.remaining -= 1;
      if (planned.failure.kind === 'network') throw new TypeError('fetch failed');
      return json(planned.failure.body, planned.failure.status);
    }
    return defaultResponse(operation, url, body, sequence);
  });

  return {
    calls,
    fetch: fetchMock,
    install() {
      vi.stubGlobal('fetch', fetchMock);
    },
    callsTo(operation: Operation) {
      return calls.filter((call) => call.operation === operation);
    },
    /** Faz a operação responder com erro HTTP nas próximas `times` chamadas. */
    fail(
      operation: Operation,
      status: number,
      body: unknown = { message: 'Erro simulado' },
      times = Number.POSITIVE_INFINITY,
    ) {
      failures.set(operation, { failure: { kind: 'http', status, body }, remaining: times });
    },
    /** Faz a operação ficar sem resposta (falha de rede) nas próximas `times` chamadas. */
    networkError(operation: Operation, times = Number.POSITIVE_INFINITY) {
      failures.set(operation, { failure: { kind: 'network' }, remaining: times });
    },
    /** Faz a operação demorar, como o LinkedIn real, para simular requisições sobrepostas. */
    slowDown(operation: Operation, ms: number) {
      latencies.set(operation, ms);
    },
  };
}

export type FakeLinkedIn = ReturnType<typeof createFakeLinkedIn>;
