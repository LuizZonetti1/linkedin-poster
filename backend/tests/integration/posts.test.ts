import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app';
import { timing } from '../../src/lib/timing';
import {
  MAX_FILE_SIZE_BYTES,
  MAX_FILES_PER_POST,
  MAX_TOTAL_SIZE_BYTES,
} from '../../src/middleware/upload';
import {
  authHeader,
  connectLinkedIn,
  createConnectedUser,
  createPost,
  createUser,
  db,
} from '../helpers/db';
import {
  createFakeLinkedIn,
  FAKE_IMAGE_URN,
  FAKE_POST_URN,
  FAKE_VIDEO_URN,
  type FakeLinkedIn,
  fakeImageUrn,
  VIDEO_PART_SIZE,
} from '../helpers/fakeLinkedIn';
import { gifFile, jpegFile, mp4File, pngFile } from '../helpers/files';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

// O fetch de verdade, guardado antes de o LinkedIn falso tomar o lugar dele
const realFetch = globalThis.fetch;

let linkedin: FakeLinkedIn;

beforeEach(() => {
  linkedin = createFakeLinkedIn();
  linkedin.install();
  // As esperas entre tentativas de criar post com mídia não atrasam os testes.
  vi.spyOn(timing, 'sleep').mockResolvedValue();
});

function publish(auth: string) {
  return request(app).post('/posts').set('Authorization', auth);
}

function sentPost() {
  return linkedin.callsTo('posts.create')[0]?.body as Record<string, unknown> | undefined;
}

/** Bytes enviados ao LinkedIn para a imagem que recebeu o URN de número `sequence`. */
function uploadedBytes(sequence: number) {
  return linkedin
    .callsTo('images.upload')
    .find((call) => call.url.pathname === `/dms-uploads/image-${sequence}`)?.body;
}

describe('POST /posts (UC04)', () => {
  it('exige token, sem ler o arquivo (RNF03)', async () => {
    const response = await request(app).post('/posts').field('text', 'Olá');

    expect(response.status).toBe(401);
  });

  describe('publicação', () => {
    it('publica um post só de texto e devolve o link (RF07, RF14, RF15)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({ text: 'Meu primeiro post pelo LinkPost' });

      expect(response.status).toBe(201);
      expect(response.body.post).toMatchObject({
        text: 'Meu primeiro post pelo LinkPost',
        status: 'PUBLISHED',
        visibility: 'PUBLIC',
        mediaType: null,
        mediaCount: 0,
        linkedinPostUrn: FAKE_POST_URN,
        postUrl: `https://www.linkedin.com/feed/update/${FAKE_POST_URN}/`,
        error: null,
      });
      expect(response.body.post.publishedAt).toEqual(expect.any(String));
      expect(sentPost()).toEqual({
        author: 'urn:li:person:abc123',
        commentary: 'Meu primeiro post pelo LinkPost',
        visibility: 'PUBLIC',
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      });
      expect(db.post.rows).toHaveLength(1);
      expect(db.post.rows[0]?.status).toBe('PUBLISHED');
    });

    it('aceita multipart/form-data só com texto', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).field('text', 'Via formulário');

      expect(response.status).toBe(201);
      expect(response.body.post.status).toBe('PUBLISHED');
    });

    it('envia o texto escapado no commentary, mas guarda o original', async () => {
      const { auth } = await createConnectedUser();
      const text = 'LinkPost (v1) com @time e #typescript';

      const response = await publish(auth).send({ text });

      expect(sentPost()?.commentary).toBe('LinkPost \\(v1\\) com \\@time e #typescript');
      expect(response.body.post.text).toBe(text);
    });

    it('publica só para conexões quando escolhido (RF11)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({ text: 'Só conexões', visibility: 'CONNECTIONS' });

      expect(response.body.post.visibility).toBe('CONNECTIONS');
      expect(sentPost()?.visibility).toBe('CONNECTIONS');
    });

    it('inclui o link ao final do texto, sem enviar mídia (RF10, UC04 A2)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Leia o artigo')
        .field('linkUrl', 'https://exemplo.com/artigo');

      expect(response.status).toBe(201);
      expect(response.body.post.linkUrl).toBe('https://exemplo.com/artigo');
      expect(sentPost()?.commentary).toBe('Leia o artigo\n\nhttps://exemplo.com/artigo');
      expect(sentPost()).not.toHaveProperty('content');
      expect(linkedin.callsTo('images.initializeUpload')).toHaveLength(0);
    });

    it('publica com imagem: inicializa, envia o arquivo e referencia o URN (RF08)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Com foto')
        .attach('file', jpegFile(5000), { filename: 'foto.jpg', contentType: 'image/jpeg' });

      expect(response.status).toBe(201);
      expect(response.body.post).toMatchObject({
        status: 'PUBLISHED',
        mediaType: 'IMAGE',
        mediaCount: 1,
      });
      expect(linkedin.callsTo('images.initializeUpload')[0]?.body).toEqual({
        initializeUploadRequest: { owner: 'urn:li:person:abc123' },
      });
      expect(linkedin.callsTo('images.upload')[0]?.body).toEqual({ bytes: 5000 });
      expect(sentPost()?.content).toEqual({ media: { id: FAKE_IMAGE_URN } });
    });

    it('publica várias imagens num post só, na ordem escolhida (RF08, RN03)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Álbum')
        .attach('file', jpegFile(1000), { filename: 'a.jpg', contentType: 'image/jpeg' })
        .attach('file', pngFile(2000), { filename: 'b.png', contentType: 'image/png' })
        .attach('file', gifFile(3000), { filename: 'c.gif', contentType: 'image/gif' });

      expect(response.status).toBe(201);
      expect(response.body.post).toMatchObject({
        status: 'PUBLISHED',
        mediaType: 'IMAGE',
        mediaCount: 3,
      });
      expect(linkedin.callsTo('images.upload')).toHaveLength(3);
      expect([1, 2, 3].map(uploadedBytes)).toEqual([
        { bytes: 1000 },
        { bytes: 2000 },
        { bytes: 3000 },
      ]);
      expect(sentPost()?.content).toEqual({
        multiImage: {
          images: [{ id: fakeImageUrn(1) }, { id: fakeImageUrn(2) }, { id: fakeImageUrn(3) }],
        },
      });
    });

    it(`aceita até ${MAX_FILES_PER_POST} imagens (RN03)`, async () => {
      const { auth } = await createConnectedUser();
      let form = publish(auth).field('text', 'Muitas fotos');
      for (let index = 0; index < MAX_FILES_PER_POST; index += 1) {
        form = form.attach('file', jpegFile(), {
          filename: `foto-${index}.jpg`,
          contentType: 'image/jpeg',
        });
      }

      const response = await form;

      expect(response.status).toBe(201);
      expect(response.body.post).toMatchObject({ status: 'PUBLISHED', mediaCount: 20 });
      const content = sentPost()?.content as { multiImage: { images: { id: string }[] } };
      expect(content.multiImage.images.map((image) => image.id)).toEqual(
        Array.from({ length: MAX_FILES_PER_POST }, (_, index) => fakeImageUrn(index + 1)),
      );
    });

    it('publica com vídeo em partes e finaliza com os ETags em ordem (RF09)', async () => {
      const { auth } = await createConnectedUser();
      const size = 2 * VIDEO_PART_SIZE + 1000;

      const response = await publish(auth)
        .field('text', 'Com vídeo')
        .attach('file', mp4File(size), { filename: 'video.mp4', contentType: 'video/mp4' });

      expect(response.status).toBe(201);
      expect(response.body.post).toMatchObject({
        status: 'PUBLISHED',
        mediaType: 'VIDEO',
        mediaCount: 1,
      });
      expect(linkedin.callsTo('videos.initializeUpload')[0]?.body).toMatchObject({
        initializeUploadRequest: { owner: 'urn:li:person:abc123', fileSizeBytes: size },
      });
      expect(linkedin.callsTo('videos.uploadPart').map((call) => call.body)).toEqual([
        { bytes: VIDEO_PART_SIZE },
        { bytes: VIDEO_PART_SIZE },
        { bytes: 1000 },
      ]);
      expect(linkedin.callsTo('videos.finalizeUpload')[0]?.body).toEqual({
        finalizeUploadRequest: {
          video: FAKE_VIDEO_URN,
          uploadToken: '',
          uploadedPartIds: ['etag-parte-0', 'etag-parte-1', 'etag-parte-2'],
        },
      });
      expect(sentPost()?.content).toEqual({ media: { id: FAKE_VIDEO_URN } });
    });

    it('não guarda o token do LinkedIn em nenhuma resposta (RNF21)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({ text: 'Olá' });

      expect(JSON.stringify(response.body)).not.toContain('token-do-linkedin-falso');
    });
  });

  describe('validação do texto (RN02)', () => {
    it.each([
      ['vazio', ''],
      ['só espaços', '   \n  '],
    ])('recusa texto %s', async (_label, text) => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({ text });

      expect(response.status).toBe(400);
      expect(response.body.error.fields.text).toBe('Escreva o texto do post.');
      expect(linkedin.calls).toHaveLength(0);
    });

    it('aceita exatamente 3.000 caracteres e recusa 3.001', async () => {
      const { auth } = await createConnectedUser();

      const ok = await publish(auth).send({ text: 'a'.repeat(3000) });
      const tooLong = await publish(auth).send({ text: 'a'.repeat(3001) });

      expect(ok.status).toBe(201);
      expect(tooLong.status).toBe(400);
      expect(tooLong.body.error.fields.text).toMatch(/3\.000 caracteres/);
    });

    it('recusa quando o texto com o link passa de 3.000 caracteres', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({
        text: 'a'.repeat(2990),
        linkUrl: 'https://exemplo.com/artigo',
      });

      expect(response.status).toBe(400);
      expect(response.body.error.fields.text).toMatch(/Com o link/);
    });

    it('recusa link que não é http ou https', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth).send({ text: 'Olá', linkUrl: 'javascript:alert(1)' });

      expect(response.status).toBe(400);
      expect(response.body.error.fields).toHaveProperty('linkUrl');
    });
  });

  describe('anexos (RN03, RN04)', () => {
    it('recusa arquivo e link no mesmo post (RN03)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Dois anexos')
        .field('linkUrl', 'https://exemplo.com')
        .attach('file', jpegFile(), { filename: 'foto.jpg', contentType: 'image/jpeg' });

      expect(response.status).toBe(400);
      expect(response.body.error.fields).toHaveProperty('linkUrl');
      expect(db.post.rows).toHaveLength(0);
      expect(linkedin.calls).toHaveLength(0);
    });

    it('recusa imagens e link no mesmo post (RN03)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Fotos e link')
        .field('linkUrl', 'https://exemplo.com')
        .attach('file', jpegFile(), { filename: 'a.jpg', contentType: 'image/jpeg' })
        .attach('file', pngFile(), { filename: 'b.png', contentType: 'image/png' });

      expect(response.status).toBe(400);
      expect(db.post.rows).toHaveLength(0);
    });

    it.each([
      ['vídeo e imagem', [mp4File(), 'v.mp4', 'video/mp4'], [jpegFile(), 'a.jpg', 'image/jpeg']],
      ['dois vídeos', [mp4File(), 'v1.mp4', 'video/mp4'], [mp4File(), 'v2.mp4', 'video/mp4']],
    ] as const)('recusa %s no mesmo post (RN03)', async (_label, first, second) => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Misturado')
        .attach('file', first[0], { filename: first[1], contentType: first[2] })
        .attach('file', second[0], { filename: second[1], contentType: second[2] });

      expect(response.status).toBe(400);
      expect(response.body.error.fields.file).toBe(
        'Um vídeo vai sozinho no post. Escolha um vídeo ou até 20 imagens.',
      );
      expect(db.post.rows).toHaveLength(0);
      expect(linkedin.calls).toHaveLength(0);
    });

    it(`recusa mais de ${MAX_FILES_PER_POST} arquivos (RN03)`, async () => {
      const { auth } = await createConnectedUser();
      let form = publish(auth).field('text', 'Fotos demais');
      for (let index = 0; index <= MAX_FILES_PER_POST; index += 1) {
        form = form.attach('file', jpegFile(), {
          filename: `foto-${index}.jpg`,
          contentType: 'image/jpeg',
        });
      }

      const response = await form;

      expect(response.status).toBe(400);
      expect(response.body.error.fields.file).toBe('Envie no máximo 20 imagens por post.');
      expect(db.post.rows).toHaveLength(0);
    });

    it('recusa quando os arquivos somam mais de 100 MB (RN04)', async () => {
      const { auth } = await createConnectedUser();
      // Cada um abaixo de 50 MB; juntos passam do total
      const size = Math.ceil(MAX_TOTAL_SIZE_BYTES / 3) + 1024 * 1024;

      const response = await publish(auth)
        .field('text', 'Fotos pesadas')
        .attach('file', jpegFile(size), { filename: 'a.jpg', contentType: 'image/jpeg' })
        .attach('file', jpegFile(size), { filename: 'b.jpg', contentType: 'image/jpeg' })
        .attach('file', jpegFile(size), { filename: 'c.jpg', contentType: 'image/jpeg' });

      expect(response.status).toBe(413);
      expect(response.body.error.code).toBe('FILES_TOO_LARGE');
      expect(db.post.rows).toHaveLength(0);
    });

    it('confere o total também quando o envio vem sem Content-Length (RN04)', async () => {
      const { auth } = await createConnectedUser();
      const size = Math.ceil(MAX_TOTAL_SIZE_BYTES / 3) + 1024 * 1024;
      const form = new FormData();
      form.append('text', 'Fotos pesadas');
      for (const name of ['a.jpg', 'b.jpg', 'c.jpg']) {
        form.append('file', new Blob([jpegFile(size)], { type: 'image/jpeg' }), name);
      }
      // Como stream, o corpo vai em partes (chunked), sem o tamanho declarado
      const encoded = new Response(form);
      const server = app.listen(0);
      const { port } = server.address() as AddressInfo;

      try {
        const response = await realFetch(`http://127.0.0.1:${port}/posts`, {
          method: 'POST',
          headers: {
            Authorization: auth,
            'Content-Type': encoded.headers.get('content-type') ?? '',
          },
          body: encoded.body,
          duplex: 'half',
        } as RequestInit);
        const body = (await response.json()) as { error: { code: string } };

        expect(response.status).toBe(413);
        expect(body.error.code).toBe('FILES_TOO_LARGE');
        expect(db.post.rows).toHaveLength(0);
      } finally {
        server.close();
      }
    });

    it('recusa formato não aceito (RN04, UC04 E2)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'PDF')
        .attach('file', Buffer.from('%PDF-1.7'), {
          filename: 'doc.pdf',
          contentType: 'application/pdf',
        });

      expect(response.status).toBe(415);
      expect(response.body.error.code).toBe('UNSUPPORTED_FILE_TYPE');
      expect(db.post.rows).toHaveLength(0);
    });

    it('recusa arquivo cujo conteúdo não bate com o tipo informado (RN04)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Falso PNG')
        .attach('file', Buffer.from('não sou uma imagem'), {
          filename: 'falso.png',
          contentType: 'image/png',
        });

      expect(response.status).toBe(415);
      expect(linkedin.calls).toHaveLength(0);
    });

    it('recusa arquivo acima de 50 MB (RN04, UC04 E2)', async () => {
      const { auth } = await createConnectedUser();

      const response = await publish(auth)
        .field('text', 'Vídeo enorme')
        .attach('file', mp4File(MAX_FILE_SIZE_BYTES + 1), {
          filename: 'grande.mp4',
          contentType: 'video/mp4',
        });

      expect(response.status).toBe(413);
      expect(response.body.error.code).toBe('FILE_TOO_LARGE');
      expect(db.post.rows).toHaveLength(0);
    });
  });

  describe('conexão com o LinkedIn (RN06, UC04 E3)', () => {
    it('recusa sem conexão e não cria o post', async () => {
      const user = await createUser();

      const response = await publish(authHeader(user.id)).send({ text: 'Olá' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('LINKEDIN_NOT_CONNECTED');
      expect(db.post.rows).toHaveLength(0);
    });

    it('recusa com a conexão expirada', async () => {
      const user = await createUser();
      await connectLinkedIn(user.id, new Date(Date.now() - DAY_MS));

      const response = await publish(authHeader(user.id)).send({ text: 'Olá' });

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'LINKEDIN_TOKEN_EXPIRED',
        message: 'Conexão com o LinkedIn expirou. Reconecte para publicar.',
      });
      expect(db.post.rows).toHaveLength(0);
    });
  });

  describe('duplicidade (RN07)', () => {
    it('recusa novo post enquanto outro está publicando', async () => {
      const { user, auth } = await createConnectedUser();
      await createPost(user.id, { status: 'PUBLISHING' });

      const response = await publish(auth).send({ text: 'Outro' });

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('POST_IN_PROGRESS');
      expect(linkedin.calls).toHaveLength(0);
    });

    it('dois cliques simultâneos publicam uma vez só', async () => {
      const { auth } = await createConnectedUser();
      // O primeiro fica em PUBLISHING esperando o LinkedIn enquanto o segundo chega.
      linkedin.slowDown('posts.create', 150);

      const responses = await Promise.all([
        publish(auth).send({ text: 'Clique duplo' }),
        publish(auth).send({ text: 'Clique duplo' }),
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
      expect(linkedin.callsTo('posts.create')).toHaveLength(1);
      expect(db.post.rows).toHaveLength(1);
    });

    it('libera um PUBLISHING interrompido há mais de 10 minutos', async () => {
      const { user, auth } = await createConnectedUser();
      const stale = await createPost(user.id, {
        status: 'PUBLISHING',
        updatedAt: new Date(Date.now() - 11 * MINUTE_MS),
      });

      const response = await publish(auth).send({ text: 'Novo' });

      expect(response.status).toBe(201);
      const released = db.post.rows.find((row) => row.id === stale.id);
      expect(released?.status).toBe('FAILED');
      expect(released?.error).toMatch(/interrompida/);
    });
  });

  describe('falhas do LinkedIn (RNF13, RN14, UC04 E4)', () => {
    it('guarda o post como FAILED com o motivo quando o LinkedIn falha', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('posts.create', 500, { message: 'Internal Server Error' });

      const response = await publish(auth).send({ text: 'Vai falhar' });

      expect(response.status).toBe(201);
      expect(response.body.post.status).toBe('FAILED');
      expect(response.body.post.error).toBe(
        'O LinkedIn ficou instável ao criar o post (erro 500). Tente novamente em alguns minutos.',
      );
      expect(db.post.rows[0]).toMatchObject({ status: 'FAILED', text: 'Vai falhar' });
      expect(linkedin.callsTo('posts.create')).toHaveLength(1);
    });

    it('registra o motivo dado pelo LinkedIn ao recusar o post', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('posts.create', 422, { message: 'Content is a duplicate' });

      const response = await publish(auth).send({ text: 'Repetido' });

      expect(response.body.post.error).toBe(
        'O LinkedIn recusou o post ao criar o post (erro 422: Content is a duplicate).',
      );
    });

    it('registra quando o LinkedIn não responde', async () => {
      const { auth } = await createConnectedUser();
      linkedin.networkError('posts.create');

      const response = await publish(auth).send({ text: 'Sem resposta' });

      expect(response.body.post.error).toMatch(/não respondeu ao criar o post/);
    });

    it('marca a conexão como expirada se o LinkedIn recusar o token', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('posts.create', 401, { message: 'Invalid access token' });

      const response = await publish(auth).send({ text: 'Token revogado' });
      const status = await request(app).get('/linkedin/status').set('Authorization', auth);

      expect(response.body.post.error).toBe(
        'Conexão com o LinkedIn expirou. Reconecte para publicar.',
      );
      expect(status.body.status).toBe('EXPIRED');
    });

    it('para no upload da imagem se ele falhar', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('images.upload', 500);

      const response = await publish(auth)
        .field('text', 'Com foto')
        .attach('file', jpegFile(), { filename: 'foto.jpg', contentType: 'image/jpeg' });

      expect(response.body.post.status).toBe('FAILED');
      expect(response.body.post.error).toMatch(/ao enviar a imagem/);
      expect(linkedin.callsTo('posts.create')).toHaveLength(0);
    });

    it('para de enviar imagens quando uma falha e não cria o post', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('images.upload', 500);
      let form = publish(auth).field('text', 'Álbum');
      for (let index = 0; index < 10; index += 1) {
        form = form.attach('file', jpegFile(), {
          filename: `foto-${index}.jpg`,
          contentType: 'image/jpeg',
        });
      }

      const response = await form;

      expect(response.body.post).toMatchObject({ status: 'FAILED', mediaCount: 10 });
      expect(response.body.post.error).toMatch(/ao enviar a imagem/);
      // Só as que já tinham começado, em paralelo, chegam ao LinkedIn
      expect(linkedin.callsTo('images.initializeUpload').length).toBeLessThan(10);
      expect(linkedin.callsTo('posts.create')).toHaveLength(0);
    });

    it('tenta de novo enquanto a mídia ainda está processando', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('posts.create', 422, { message: 'Media not ready' }, 1);

      const response = await publish(auth)
        .field('text', 'Com foto')
        .attach('file', jpegFile(), { filename: 'foto.jpg', contentType: 'image/jpeg' });

      expect(response.body.post.status).toBe('PUBLISHED');
      expect(linkedin.callsTo('posts.create')).toHaveLength(2);
      expect(timing.sleep).toHaveBeenCalledWith(2000);
    });

    it('desiste depois de 3 tentativas com a mídia sem ficar pronta', async () => {
      const { auth } = await createConnectedUser();
      linkedin.fail('posts.create', 422, { message: 'Media not ready' });

      const response = await publish(auth)
        .field('text', 'Com foto')
        .attach('file', jpegFile(), { filename: 'foto.jpg', contentType: 'image/jpeg' });

      expect(response.body.post.status).toBe('FAILED');
      expect(linkedin.callsTo('posts.create')).toHaveLength(3);
    });
  });
});

describe('GET /posts (UC05)', () => {
  it('exige token (RNF03)', async () => {
    const response = await request(app).get('/posts');

    expect(response.status).toBe(401);
  });

  it('lista vazia quando não há posts (A1)', async () => {
    const { auth } = await createConnectedUser();

    const response = await request(app).get('/posts').set('Authorization', auth);

    expect(response.body).toEqual({ posts: [] });
  });

  it('lista do mais recente ao mais antigo, com link e motivo da falha (RF16, RF17)', async () => {
    const { user, auth } = await createConnectedUser();
    await createPost(user.id, {
      text: 'Antigo',
      status: 'PUBLISHED',
      linkedinPostUrn: 'urn:li:share:1',
      createdAt: new Date(Date.now() - 2 * DAY_MS),
    });
    await createPost(user.id, {
      text: 'Recente',
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 3,
      error: 'Motivo da falha',
      createdAt: new Date(Date.now() - DAY_MS),
    });

    const response = await request(app).get('/posts').set('Authorization', auth);

    expect(response.status).toBe(200);
    expect(response.body.posts.map((post: { text: string }) => post.text)).toEqual([
      'Recente',
      'Antigo',
    ]);
    expect(response.body.posts[0]).toMatchObject({
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 3,
      error: 'Motivo da falha',
      postUrl: null,
    });
    expect(response.body.posts[1].postUrl).toBe(
      'https://www.linkedin.com/feed/update/urn:li:share:1/',
    );
  });

  it('mostra só os posts do próprio usuário', async () => {
    const { auth } = await createConnectedUser();
    const other = await createUser('outra@exemplo.com');
    await createPost(other.id, { text: 'De outra pessoa' });

    const response = await request(app).get('/posts').set('Authorization', auth);

    expect(response.body.posts).toEqual([]);
  });
});

describe('POST /posts/:id/retry (UC06)', () => {
  function retry(auth: string, id: string) {
    return request(app).post(`/posts/${id}/retry`).set('Authorization', auth);
  }

  it('exige token (RNF03)', async () => {
    const response = await request(app).post('/posts/00000000-0000-4000-8000-000000000000/retry');

    expect(response.status).toBe(401);
  });

  it('reenvia um post que falhou e o mesmo registro vira PUBLISHED (RF18, RN13)', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      text: 'Tentar de novo',
      status: 'FAILED',
      error: 'x',
    });

    const response = await retry(auth, failed.id);

    expect(response.status).toBe(200);
    expect(response.body.post).toMatchObject({
      id: failed.id,
      status: 'PUBLISHED',
      error: null,
      linkedinPostUrn: FAKE_POST_URN,
    });
    expect(db.post.rows).toHaveLength(1);
    expect(sentPost()?.commentary).toBe('Tentar de novo');
  });

  it('reenvia o link junto com o texto', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      text: 'Com link',
      linkUrl: 'https://exemplo.com',
      status: 'FAILED',
    });

    await retry(auth, failed.id);

    expect(sentPost()?.commentary).toBe('Com link\n\nhttps://exemplo.com');
  });

  it('continua FAILED com o novo motivo se falhar de novo', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, { status: 'FAILED', error: 'motivo antigo' });
    linkedin.fail('posts.create', 503);

    const response = await retry(auth, failed.id);

    expect(response.body.post.status).toBe('FAILED');
    expect(response.body.post.error).toMatch(/erro 503/);
  });

  it('recusa reenviar post já publicado (RN08)', async () => {
    const { user, auth } = await createConnectedUser();
    const published = await createPost(user.id, { status: 'PUBLISHED' });

    const response = await retry(auth, published.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('POST_NOT_RETRYABLE');
    expect(linkedin.calls).toHaveLength(0);
  });

  it('recusa reenviar post que ainda está publicando (RN07)', async () => {
    const { user, auth } = await createConnectedUser();
    const publishing = await createPost(user.id, { status: 'PUBLISHING' });

    const response = await retry(auth, publishing.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('POST_IN_PROGRESS');
  });

  it('não encontra post de outro usuário', async () => {
    const { auth } = await createConnectedUser();
    const other = await createUser('outra@exemplo.com');
    const othersPost = await createPost(other.id, { status: 'FAILED' });

    const response = await retry(auth, othersPost.id);

    expect(response.status).toBe(404);
    expect(db.post.rows[0]?.status).toBe('FAILED');
  });

  it('pede o arquivo de novo para post que tinha imagem (RN08, UC06 A1)', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 1,
    });

    const response = await retry(auth, failed.id);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MEDIA_REQUIRED');
    expect(response.body.error.message).toBe(
      'Este post tinha uma imagem. Anexe o arquivo de novo para reenviar.',
    );
    expect(db.post.rows[0]?.status).toBe('FAILED');
  });

  it('pede todas as imagens de novo para post que tinha várias (RN08)', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 3,
    });

    const response = await retry(auth, failed.id);

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe(
      'Este post tinha 3 imagens. Anexe os arquivos de novo para reenviar.',
    );
  });

  it('reenvia post com imagem quando o arquivo vem de novo', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 1,
    });

    const response = await retry(auth, failed.id).attach('file', jpegFile(), {
      filename: 'foto.jpg',
      contentType: 'image/jpeg',
    });

    expect(response.body.post.status).toBe('PUBLISHED');
    expect(sentPost()?.content).toEqual({ media: { id: FAKE_IMAGE_URN } });
  });

  it('reenvia post com várias imagens quando todas vêm de novo', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 2,
    });

    const response = await retry(auth, failed.id)
      .attach('file', jpegFile(), { filename: 'a.jpg', contentType: 'image/jpeg' })
      .attach('file', pngFile(), { filename: 'b.png', contentType: 'image/png' });

    expect(response.body.post).toMatchObject({ status: 'PUBLISHED', mediaCount: 2 });
    expect(sentPost()?.content).toEqual({
      multiImage: { images: [{ id: fakeImageUrn(1) }, { id: fakeImageUrn(2) }] },
    });
  });

  it('recusa reenviar com outra quantidade de imagens (RN08)', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 3,
    });

    const response = await retry(auth, failed.id)
      .attach('file', jpegFile(), { filename: 'a.jpg', contentType: 'image/jpeg' })
      .attach('file', pngFile(), { filename: 'b.png', contentType: 'image/png' });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: 'MEDIA_COUNT_MISMATCH',
      message: 'Este post tinha 3 imagens. Anexe as 3 de novo para reenviar.',
    });
    expect(linkedin.calls).toHaveLength(0);
    expect(db.post.rows[0]?.status).toBe('FAILED');
  });

  it('recusa arquivo de tipo diferente do original', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, {
      status: 'FAILED',
      mediaType: 'IMAGE',
      mediaCount: 1,
    });

    const response = await retry(auth, failed.id).attach('file', mp4File(), {
      filename: 'video.mp4',
      contentType: 'video/mp4',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MEDIA_TYPE_MISMATCH');
  });

  it('recusa arquivo para post que não tinha mídia', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, { status: 'FAILED' });

    const response = await retry(auth, failed.id).attach('file', jpegFile(), {
      filename: 'foto.jpg',
      contentType: 'image/jpeg',
    });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Este post não tinha arquivo anexado.');
  });

  it('exige a conexão com o LinkedIn e mantém o post FAILED (RN06)', async () => {
    const user = await createUser();
    const failed = await createPost(user.id, { status: 'FAILED' });

    const response = await retry(authHeader(user.id), failed.id);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('LINKEDIN_NOT_CONNECTED');
    expect(db.post.rows[0]?.status).toBe('FAILED');
  });

  it('dois cliques simultâneos reenviam uma vez só (RN07)', async () => {
    const { user, auth } = await createConnectedUser();
    const failed = await createPost(user.id, { status: 'FAILED' });
    linkedin.slowDown('posts.create', 150);

    const responses = await Promise.all([retry(auth, failed.id), retry(auth, failed.id)]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(linkedin.callsTo('posts.create')).toHaveLength(1);
  });

  it('recusa id inválido', async () => {
    const { auth } = await createConnectedUser();

    const response = await retry(auth, 'nao-e-uuid');

    expect(response.status).toBe(400);
  });
});

describe('posts publicados não são editados nem excluídos (RN11)', () => {
  it('não existe rota para editar um post', async () => {
    const { user, auth } = await createConnectedUser();
    const post = await createPost(user.id, { status: 'PUBLISHED' });

    for (const method of ['patch', 'put'] as const) {
      const response = await request(app)[method](`/posts/${post.id}`).set('Authorization', auth);
      expect(response.status).toBe(404);
    }
  });

  it('cancelar e mudar o horário só valem para agendados: o publicado fica (RN17)', async () => {
    const { user, auth } = await createConnectedUser();
    const post = await createPost(user.id, { status: 'PUBLISHED' });

    const cancel = await request(app).delete(`/posts/${post.id}`).set('Authorization', auth);
    const reschedule = await request(app)
      .patch(`/posts/${post.id}/schedule`)
      .set('Authorization', auth)
      .send({ scheduledAt: new Date(Date.now() + DAY_MS).toISOString() });

    for (const response of [cancel, reschedule]) {
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('POST_NOT_SCHEDULED');
    }
    expect(await db.post.findUnique({ where: { id: post.id } })).toMatchObject({
      status: 'PUBLISHED',
    });
  });
});
