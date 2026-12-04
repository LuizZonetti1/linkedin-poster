import { beforeEach, describe, expect, it } from 'vitest';
import { LinkedInApiError, linkedinClient, linkedinPostUrl } from '../../src/lib/linkedinClient';
import type { LinkedInPostBody } from '../../src/types/linkedin';
import {
  createFakeLinkedIn,
  FAKE_ACCESS_TOKEN,
  FAKE_POST_URN,
  type FakeLinkedIn,
} from '../helpers/fakeLinkedIn';
import { testEnv } from '../helpers/testEnv';

const postBody: LinkedInPostBody = {
  author: 'urn:li:person:abc123',
  commentary: 'Olá',
  visibility: 'PUBLIC',
  distribution: {
    feedDistribution: 'MAIN_FEED',
    targetEntities: [],
    thirdPartyDistributionChannels: [],
  },
  lifecycleState: 'PUBLISHED',
  isReshareDisabledByAuthor: false,
};

describe('linkedinClient', () => {
  let linkedin: FakeLinkedIn;

  beforeEach(() => {
    linkedin = createFakeLinkedIn();
    linkedin.install();
  });

  it('monta a URL de autorização com client_id, redirect_uri, escopos e state', () => {
    const url = new URL(linkedinClient.buildAuthorizationUrl('meu-state'));

    expect(url.origin + url.pathname).toBe('https://www.linkedin.com/oauth/v2/authorization');
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe(testEnv.LINKEDIN_CLIENT_ID);
    expect(url.searchParams.get('redirect_uri')).toBe(testEnv.LINKEDIN_REDIRECT_URI);
    expect(url.searchParams.get('scope')).toBe('openid profile w_member_social');
    expect(url.searchParams.get('state')).toBe('meu-state');
    expect(url.toString()).not.toContain(testEnv.LINKEDIN_CLIENT_SECRET);
  });

  it('troca o code pelo token em form-urlencoded, com o client_secret', async () => {
    const result = await linkedinClient.exchangeCodeForToken('code-123');

    const [call] = linkedin.callsTo('oauth.accessToken');
    expect(call?.headers.get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(call?.body).toEqual({
      grant_type: 'authorization_code',
      code: 'code-123',
      client_id: testEnv.LINKEDIN_CLIENT_ID,
      client_secret: testEnv.LINKEDIN_CLIENT_SECRET,
      redirect_uri: testEnv.LINKEDIN_REDIRECT_URI,
    });
    expect(result).toEqual({ accessToken: FAKE_ACCESS_TOKEN, expiresIn: 5184000 });
  });

  it('envia LinkedIn-Version do env e X-Restli-Protocol-Version em toda chamada à API (RNF18)', async () => {
    await linkedinClient.getUserInfo('tk');
    await linkedinClient.initializeImageUpload('tk', 'urn:li:person:abc123');
    await linkedinClient.initializeVideoUpload('tk', 'urn:li:person:abc123', 10);
    await linkedinClient.finalizeVideoUpload('tk', {
      video: 'v',
      uploadToken: '',
      uploadedPartIds: [],
    });
    await linkedinClient.createPost('tk', postBody);

    const apiCalls = linkedin.calls.filter((call) => call.url.host === 'api.linkedin.com');
    expect(apiCalls).toHaveLength(5);
    for (const call of apiCalls) {
      expect(call.headers.get('authorization')).toBe('Bearer tk');
      expect(call.headers.get('linkedin-version')).toBe(testEnv.LINKEDIN_API_VERSION);
      expect(call.headers.get('x-restli-protocol-version')).toBe('2.0.0');
    }
  });

  it('envia o token no upload de imagem', async () => {
    const { uploadUrl } = await linkedinClient.initializeImageUpload('tk', 'urn:li:person:abc123');
    await linkedinClient.uploadImage('tk', uploadUrl, new Uint8Array([1, 2, 3]));

    const [call] = linkedin.callsTo('images.upload');
    expect(call?.method).toBe('PUT');
    expect(call?.headers.get('authorization')).toBe('Bearer tk');
    expect(call?.body).toEqual({ bytes: 3 });
  });

  it('não envia o token nas partes do vídeo e devolve o ETag sem aspas', async () => {
    const { uploadInstructions } = await linkedinClient.initializeVideoUpload(
      'tk',
      'urn:li:person:abc123',
      100,
    );
    const etag = await linkedinClient.uploadVideoPart(
      uploadInstructions[0] as (typeof uploadInstructions)[number],
      new Uint8Array(100),
    );

    const [call] = linkedin.callsTo('videos.uploadPart');
    expect(call?.headers.get('authorization')).toBeNull();
    expect(call?.headers.get('content-type')).toBe('application/octet-stream');
    expect(etag).toBe('etag-parte-0');
  });

  it('devolve o URN do header x-restli-id ao criar o post', async () => {
    await expect(linkedinClient.createPost('tk', postBody)).resolves.toBe(FAKE_POST_URN);
    expect(linkedin.callsTo('posts.create')[0]?.body).toEqual(postBody);
  });

  it('converte resposta de erro em LinkedInApiError com status e mensagem', async () => {
    linkedin.fail('posts.create', 422, { message: 'commentary is too long', status: 422 });

    const error = await linkedinClient.createPost('tk', postBody).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(LinkedInApiError);
    expect(error).toMatchObject({
      status: 422,
      operation: 'posts.create',
      message: 'commentary is too long',
    });
  });

  it('converte falha de rede em LinkedInApiError com status 0', async () => {
    linkedin.networkError('userinfo');

    await expect(linkedinClient.getUserInfo('tk')).rejects.toMatchObject({
      status: 0,
      message: 'O LinkedIn não respondeu.',
    });
  });

  it('monta o link público do post', () => {
    expect(linkedinPostUrl('urn:li:share:123')).toBe(
      'https://www.linkedin.com/feed/update/urn:li:share:123/',
    );
  });
});
