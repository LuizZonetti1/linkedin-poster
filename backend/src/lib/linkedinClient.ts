import { env } from '../config/env';
import type {
  LinkedInImageUploadResponse,
  LinkedInPostBody,
  LinkedInTokenResponse,
  LinkedInUploadInstruction,
  LinkedInUserInfo,
  LinkedInVideoUploadResponse,
} from '../types/linkedin';
import { logger } from './logger';

/**
 * Única porta de saída para o LinkedIn. Usa o fetch nativo; toda chamada à
 * api.linkedin.com leva LinkedIn-Version (RNF18) e X-Restli-Protocol-Version.
 * Cada chamada é registrada com operação, status e duração, nunca com token
 * nem com a URL assinada de upload (RNF19, RNF21).
 */

const OAUTH_BASE_URL = 'https://www.linkedin.com/oauth/v2';
const API_BASE_URL = 'https://api.linkedin.com';
export const LINKEDIN_SCOPES = ['openid', 'profile', 'w_member_social'] as const;

const JSON_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 120_000;
const MAX_ERROR_MESSAGE_LENGTH = 300;

export class LinkedInApiError extends Error {
  readonly operation: string;
  /** Status HTTP devolvido pelo LinkedIn; 0 quando ele não respondeu. */
  readonly status: number;

  constructor(operation: string, status: number, message: string) {
    super(message);
    this.name = 'LinkedInApiError';
    this.operation = operation;
    this.status = status;
  }
}

type SendOptions = {
  operation: string;
  method: 'GET' | 'POST' | 'PUT';
  url: string;
  headers?: Record<string, string>;
  body?: RequestInit['body'];
  timeoutMs?: number;
};

/** Host e caminho para o log; URLs de upload são assinadas e ficam de fora. */
function logTarget(url: string) {
  const { host, pathname } = new URL(url);
  return pathname.startsWith('/dms-uploads') ? `${host}/dms-uploads/…` : `${host}${pathname}`;
}

async function readErrorMessage(response: Response) {
  try {
    const body = (await response.json()) as Record<string, unknown>;
    const message = body.message ?? body.error_description ?? body.error;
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
}: SendOptions) {
  const target = logTarget(url);
  const startedAt = performance.now();
  const durationMs = () => Math.round(performance.now() - startedAt);

  let response: Response;
  try {
    response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    logger.error('Chamada ao LinkedIn sem resposta', {
      operation,
      method,
      target,
      durationMs: durationMs(),
      error: error instanceof Error ? error.name : 'unknown',
    });
    throw new LinkedInApiError(operation, 0, 'O LinkedIn não respondeu.');
  }

  const log = response.ok ? logger.info : logger.warn;
  log('Chamada ao LinkedIn', {
    operation,
    method,
    target,
    status: response.status,
    durationMs: durationMs(),
  });

  if (!response.ok) {
    throw new LinkedInApiError(operation, response.status, await readErrorMessage(response));
  }
  return response;
}

function apiHeaders(accessToken: string, extra: Record<string, string> = {}) {
  return {
    Authorization: `Bearer ${accessToken}`,
    'LinkedIn-Version': env.LINKEDIN_API_VERSION,
    'X-Restli-Protocol-Version': '2.0.0',
    ...extra,
  };
}

function jsonHeaders(accessToken: string) {
  return apiHeaders(accessToken, { 'Content-Type': 'application/json' });
}

export const linkedinClient = {
  /** URL de autorização do OAuth 2.0 (UC03, passo 4). */
  buildAuthorizationUrl(state: string) {
    const url = new URL(`${OAUTH_BASE_URL}/authorization`);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('client_id', env.LINKEDIN_CLIENT_ID);
    url.searchParams.set('redirect_uri', env.LINKEDIN_REDIRECT_URI);
    url.searchParams.set('state', state);
    url.searchParams.set('scope', LINKEDIN_SCOPES.join(' '));
    return url.toString();
  },

  /** Troca o code pelo access token; usa o client_secret, por isso só no servidor. */
  async exchangeCodeForToken(code: string) {
    const response = await send({
      operation: 'oauth.accessToken',
      method: 'POST',
      url: `${OAUTH_BASE_URL}/accessToken`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        client_id: env.LINKEDIN_CLIENT_ID,
        client_secret: env.LINKEDIN_CLIENT_SECRET,
        redirect_uri: env.LINKEDIN_REDIRECT_URI,
      }),
    });
    const data = (await response.json()) as LinkedInTokenResponse;
    return { accessToken: data.access_token, expiresIn: data.expires_in };
  },

  /** `sub` do OpenID Connect; o autor dos posts é urn:li:person:{sub}. */
  async getUserInfo(accessToken: string) {
    const response = await send({
      operation: 'userinfo',
      method: 'GET',
      url: `${API_BASE_URL}/v2/userinfo`,
      headers: apiHeaders(accessToken),
    });
    const data = (await response.json()) as LinkedInUserInfo;
    return { sub: data.sub };
  },

  async initializeImageUpload(accessToken: string, owner: string) {
    const response = await send({
      operation: 'images.initializeUpload',
      method: 'POST',
      url: `${API_BASE_URL}/rest/images?action=initializeUpload`,
      headers: jsonHeaders(accessToken),
      body: JSON.stringify({ initializeUploadRequest: { owner } }),
    });
    const { value } = (await response.json()) as LinkedInImageUploadResponse;
    return { uploadUrl: value.uploadUrl, image: value.image };
  },

  /** O upload de imagem exige o token no header Authorization. */
  async uploadImage(accessToken: string, uploadUrl: string, file: Uint8Array) {
    await send({
      operation: 'images.upload',
      method: 'PUT',
      url: uploadUrl,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/octet-stream',
      },
      body: file,
      timeoutMs: UPLOAD_TIMEOUT_MS,
    });
  },

  async initializeVideoUpload(accessToken: string, owner: string, fileSizeBytes: number) {
    const response = await send({
      operation: 'videos.initializeUpload',
      method: 'POST',
      url: `${API_BASE_URL}/rest/videos?action=initializeUpload`,
      headers: jsonHeaders(accessToken),
      body: JSON.stringify({
        initializeUploadRequest: {
          owner,
          fileSizeBytes,
          uploadCaptions: false,
          uploadThumbnail: false,
        },
      }),
    });
    const { value } = (await response.json()) as LinkedInVideoUploadResponse;
    return {
      video: value.video,
      uploadToken: value.uploadToken,
      uploadInstructions: value.uploadInstructions,
    };
  },

  /**
   * Envia uma parte do vídeo. A URL já é assinada e a documentação pede que a
   * chamada vá sem o token. Devolve o ETag (sem aspas) para o finalizeUpload.
   */
  async uploadVideoPart(instruction: LinkedInUploadInstruction, chunk: Uint8Array) {
    const response = await send({
      operation: 'videos.uploadPart',
      method: 'PUT',
      url: instruction.uploadUrl,
      headers: { 'Content-Type': 'application/octet-stream' },
      body: chunk,
      timeoutMs: UPLOAD_TIMEOUT_MS,
    });
    const etag = response.headers.get('etag');
    if (!etag) {
      throw new LinkedInApiError(
        'videos.uploadPart',
        response.status,
        'O LinkedIn não confirmou o envio de uma parte do vídeo.',
      );
    }
    return etag.replaceAll('"', '');
  },

  async finalizeVideoUpload(
    accessToken: string,
    input: { video: string; uploadToken: string; uploadedPartIds: string[] },
  ) {
    await send({
      operation: 'videos.finalizeUpload',
      method: 'POST',
      url: `${API_BASE_URL}/rest/videos?action=finalizeUpload`,
      headers: jsonHeaders(accessToken),
      body: JSON.stringify({ finalizeUploadRequest: input }),
    });
  },

  /** Cria o post e devolve o URN que vem no header x-restli-id. */
  async createPost(accessToken: string, body: LinkedInPostBody) {
    const response = await send({
      operation: 'posts.create',
      method: 'POST',
      url: `${API_BASE_URL}/rest/posts`,
      headers: jsonHeaders(accessToken),
      body: JSON.stringify(body),
    });
    const urn = response.headers.get('x-restli-id');
    if (!urn) {
      throw new LinkedInApiError(
        'posts.create',
        response.status,
        'O LinkedIn não devolveu o identificador do post.',
      );
    }
    return urn;
  },
};

/** Link público de um post a partir do URN (urn:li:share:… ou urn:li:ugcPost:…). */
export function linkedinPostUrl(urn: string) {
  return `https://www.linkedin.com/feed/update/${urn}/`;
}
