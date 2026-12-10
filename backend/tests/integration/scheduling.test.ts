import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app';
import { timing } from '../../src/lib/timing';
import { postsService, STORED_MEDIA_RETENTION_MS } from '../../src/services/postsService';
import {
  authHeader,
  connectLinkedIn,
  createConnectedUser,
  createPost,
  createUser,
  db,
} from '../helpers/db';
import { createFakeLinkedIn, type FakeLinkedIn } from '../helpers/fakeLinkedIn';
import { createFakeStorage, type FakeStorage } from '../helpers/fakeStorage';
import { jpegFile, pngFile } from '../helpers/files';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

let linkedin: FakeLinkedIn;
let storage: FakeStorage;

beforeEach(() => {
  linkedin = createFakeLinkedIn();
  linkedin.install();
  storage = createFakeStorage();
  storage.install();
  vi.spyOn(timing, 'sleep').mockResolvedValue();
});

function inFuture(ms: number) {
  return new Date(Date.now() + ms);
}

/** 2026-12-10T20:00:00-03:00: o formato que o front manda, no fuso de Brasília. */
function brasiliaIso(date: Date) {
  const local = new Date(date.getTime() - 3 * HOUR_MS);
  return `${local.toISOString().slice(0, 16)}:00-03:00`;
}

function schedulePost(auth: string, scheduledAt: string | Date) {
  const value = scheduledAt instanceof Date ? scheduledAt.toISOString() : scheduledAt;
  return request(app)
    .post('/posts')
    .set('Authorization', auth)
    .field('text', 'Post agendado')
    .field('scheduledAt', value);
}

/** Agenda um post com duas imagens para daqui a uma hora e devolve o id. */
async function scheduleWithImages(auth: string) {
  const response = await schedulePost(auth, inFuture(HOUR_MS))
    .attach('file', jpegFile(1000), { filename: 'a.jpg', contentType: 'image/jpeg' })
    .attach('file', pngFile(2000), { filename: 'b.png', contentType: 'image/png' });
  expect(response.status).toBe(201);
  return response.body.post.id as string;
}

function mediaOf(postId: string) {
  return db.postMedia.rows.filter((row) => row.postId === postId);
}

describe('agendar post (RF19, UC08)', () => {
  it('agenda um post só de texto sem chamar o LinkedIn nem o Storage', async () => {
    const { auth } = await createConnectedUser();
    const scheduledAt = inFuture(2 * HOUR_MS);

    const response = await request(app)
      .post('/posts')
      .set('Authorization', auth)
      .send({ text: 'Bom dia, rede', scheduledAt: scheduledAt.toISOString() });

    expect(response.status).toBe(201);
    expect(response.body.post).toMatchObject({
      text: 'Bom dia, rede',
      status: 'SCHEDULED',
      scheduledAt: scheduledAt.toISOString(),
      linkedinPostUrn: null,
      postUrl: null,
      mediaStored: false,
    });
    expect(linkedin.calls).toHaveLength(0);
    expect(storage.calls).toHaveLength(0);
  });

  it('aceita o horário de Brasília com o fuso (RN15)', async () => {
    const { auth } = await createConnectedUser();
    const wanted = brasiliaIso(inFuture(3 * HOUR_MS));

    const response = await schedulePost(auth, wanted);

    expect(response.status).toBe(201);
    expect(response.body.post.scheduledAt).toBe(new Date(wanted).toISOString());
  });

  it('guarda as imagens no bucket, na ordem do post, e não envia nada ao LinkedIn (RN19)', async () => {
    const { user, auth } = await createConnectedUser();

    const postId = await scheduleWithImages(auth);

    expect(linkedin.calls).toHaveLength(0);
    expect([...storage.files.keys()]).toEqual([`${user.id}/${postId}/0`, `${user.id}/${postId}/1`]);
    expect(storage.files.get(`${user.id}/${postId}/1`)).toMatchObject({ contentType: 'image/png' });
    expect(mediaOf(postId)).toEqual([
      expect.objectContaining({ userId: user.id, position: 0, size: 1000, deleteAfter: null }),
      expect.objectContaining({ userId: user.id, position: 1, size: 2000, deleteAfter: null }),
    ]);
    const [post] = db.post.rows;
    expect(post).toMatchObject({ status: 'SCHEDULED', mediaType: 'IMAGE', mediaCount: 2 });
  });

  it('recusa horário no passado e não guarda nada (RN15, E1)', async () => {
    const { auth } = await createConnectedUser();

    const response = await schedulePost(auth, inFuture(-MINUTE_MS)).attach('file', jpegFile(), {
      filename: 'a.jpg',
      contentType: 'image/jpeg',
    });

    expect(response.status).toBe(400);
    expect(response.body.error).toMatchObject({
      code: 'SCHEDULE_IN_PAST',
      fields: { scheduledAt: 'Escolha um horário no futuro para agendar.' },
    });
    expect(db.post.rows).toHaveLength(0);
    expect(storage.calls).toHaveLength(0);
  });

  it('recusa horário depois do fim da conexão com o LinkedIn (RN15)', async () => {
    const user = await createUser();
    await connectLinkedIn(user.id, inFuture(2 * DAY_MS));

    const response = await schedulePost(authHeader(user.id), inFuture(3 * DAY_MS));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SCHEDULE_AFTER_EXPIRY');
    expect(response.body.error.message).toMatch(
      /^A conexão com o LinkedIn vale até \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}\. Escolha um horário antes disso ou reconecte a conta\.$/,
    );
    expect(db.post.rows).toHaveLength(0);
  });

  it('recusa data e hora fora do formato', async () => {
    const { auth } = await createConnectedUser();

    const response = await schedulePost(auth, 'amanhã às 9h');

    expect(response.status).toBe(400);
    expect(response.body.error.fields.scheduledAt).toBe(
      'Informe uma data e hora válidas para agendar.',
    );
  });

  it('sem conexão com o LinkedIn, não agenda (RN06)', async () => {
    const user = await createUser();

    const response = await schedulePost(authHeader(user.id), inFuture(HOUR_MS));

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('LINKEDIN_NOT_CONNECTED');
  });

  it('se o Storage falhar no meio, apaga o que subiu e não registra o post (E3)', async () => {
    const { auth } = await createConnectedUser();
    storage.fail('upload', { skip: 1, times: 1 });

    const response = await schedulePost(auth, inFuture(HOUR_MS))
      .attach('file', jpegFile(), { filename: 'a.jpg', contentType: 'image/jpeg' })
      .attach('file', jpegFile(), { filename: 'b.jpg', contentType: 'image/jpeg' });

    expect(response.status).toBe(503);
    expect(response.body.error).toMatchObject({
      code: 'STORAGE_UNAVAILABLE',
      message: 'Não deu para guardar os arquivos agora. Tente de novo em alguns minutos.',
    });
    expect(storage.files.size).toBe(0);
    expect(storage.callsTo('remove')).toHaveLength(1);
    expect(db.post.rows).toHaveLength(0);
    expect(db.postMedia.rows).toHaveLength(0);
  });

  it('se gravar no banco falhar, apaga os arquivos que já tinham subido', async () => {
    const { auth } = await createConnectedUser();
    vi.spyOn(db.post, 'create').mockRejectedValueOnce(new Error('banco fora do ar'));

    const response = await schedulePost(auth, inFuture(HOUR_MS)).attach('file', jpegFile(), {
      filename: 'a.jpg',
      contentType: 'image/jpeg',
    });

    expect(response.status).toBe(500);
    expect(storage.files.size).toBe(0);
  });
});

describe('publicador de agendados (UC08 passo 6)', () => {
  it('publica o post vencido e marca os arquivos para a limpeza (RN16, RN19)', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);

    const outcomes = await postsService.publishDue(inFuture(2 * HOUR_MS));

    expect(outcomes).toMatchObject({ published: 1, failed: 0 });
    expect(linkedin.callsTo('images.upload')).toHaveLength(2);
    expect(linkedin.callsTo('posts.create')).toHaveLength(1);
    expect(db.post.rows[0]).toMatchObject({ id: postId, status: 'PUBLISHED' });
    for (const media of mediaOf(postId)) {
      expect((media.deleteAfter as Date).getTime()).toBeLessThanOrEqual(Date.now());
    }

    const removed = await postsService.cleanupStoredMedia(inFuture(2 * HOUR_MS));

    expect(removed).toBe(2);
    expect(storage.files.size).toBe(0);
    expect(db.postMedia.rows).toHaveLength(0);
  });

  it('não publica o que ainda não venceu', async () => {
    const { auth } = await createConnectedUser();
    await scheduleWithImages(auth);

    const outcomes = await postsService.publishDue();

    expect(outcomes.published).toBe(0);
    expect(linkedin.calls).toHaveLength(0);
    expect(db.post.rows[0]).toMatchObject({ status: 'SCHEDULED' });
  });

  it('se o LinkedIn recusar, o post vira Falhou e os arquivos ficam 7 dias (RN14, RN20)', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    linkedin.fail('posts.create', 500);

    const outcomes = await postsService.publishDue(inFuture(2 * HOUR_MS));

    expect(outcomes.failed).toBe(1);
    expect(db.post.rows[0]).toMatchObject({
      status: 'FAILED',
      error: expect.stringContaining('instável'),
    });
    for (const media of mediaOf(postId)) {
      expect((media.deleteAfter as Date).getTime()).toBeGreaterThan(
        Date.now() + STORED_MEDIA_RETENTION_MS - MINUTE_MS,
      );
    }
    expect(storage.files.size).toBe(2);

    const list = await request(app).get('/posts').set('Authorization', auth);
    expect(list.body.posts[0]).toMatchObject({ id: postId, mediaStored: true });
  });

  it('com a conexão vencida no horário, o post vira Falhou sem chamar o LinkedIn (E4)', async () => {
    const user = await createUser();
    await connectLinkedIn(user.id, inFuture(3 * HOUR_MS));
    const postId = await scheduleWithImages(authHeader(user.id));

    const outcomes = await postsService.publishDue(inFuture(2 * HOUR_MS));
    expect(outcomes.published).toBe(1);

    // Agora um segundo post, e a conexão vence antes do horário dele
    const second = await schedulePost(authHeader(user.id), inFuture(2 * HOUR_MS));
    await db.linkedInAccount.updateMany({
      where: { userId: user.id },
      data: { expiresAt: new Date() },
    });
    linkedin.calls.length = 0;

    await postsService.publishDue(inFuture(3 * HOUR_MS));

    expect(linkedin.calls).toHaveLength(0);
    expect(db.post.rows.find((row) => row.id === second.body.post.id)).toMatchObject({
      status: 'FAILED',
      error: 'Conexão com o LinkedIn expirou. Reconecte para publicar.',
    });
    expect(db.post.rows.find((row) => row.id === postId)).toMatchObject({ status: 'PUBLISHED' });
  });

  it('se não conseguir baixar os arquivos, o post vira Falhou e os arquivos ficam', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    storage.fail('download');

    await postsService.publishDue(inFuture(2 * HOUR_MS));

    expect(linkedin.calls).toHaveLength(0);
    expect(db.post.rows[0]).toMatchObject({
      status: 'FAILED',
      error:
        'Não deu para buscar os arquivos guardados do post. Tente novamente em alguns minutos.',
    });
    expect(mediaOf(postId).every((media) => media.deleteAfter instanceof Date)).toBe(true);
    expect(storage.files.size).toBe(2);
  });

  it('espera a próxima rodada se outro post estiver publicando (RN07)', async () => {
    const { user, auth } = await createConnectedUser();
    await scheduleWithImages(auth);
    await createPost(user.id, { status: 'PUBLISHING' });

    const outcomes = await postsService.publishDue(inFuture(2 * HOUR_MS));

    expect(outcomes).toMatchObject({ published: 0, postponed: 1 });
    expect(db.post.rows.find((row) => row.scheduledAt)).toMatchObject({ status: 'SCHEDULED' });
    expect(linkedin.calls).toHaveLength(0);
  });

  it('duas rodadas ao mesmo tempo publicam o post uma vez só (RNF24)', async () => {
    const { auth } = await createConnectedUser();
    await scheduleWithImages(auth);
    linkedin.slowDown('posts.create', 20);
    const later = inFuture(2 * HOUR_MS);

    const [first, second] = await Promise.all([
      postsService.publishDue(later),
      postsService.publishDue(later),
    ]);

    expect(first.published + second.published).toBe(1);
    expect(linkedin.callsTo('posts.create')).toHaveLength(1);
  });

  it('um agendado interrompido no meio vira Falhou e guarda os arquivos', async () => {
    const { user } = await createConnectedUser();
    const post = await createPost(user.id, {
      status: 'PUBLISHING',
      mediaType: 'IMAGE',
      mediaCount: 1,
      scheduledAt: new Date(Date.now() - HOUR_MS),
      updatedAt: new Date(Date.now() - HOUR_MS),
    });
    await db.postMedia.create({
      data: {
        postId: post.id,
        userId: user.id,
        position: 0,
        storageKey: `${user.id}/${post.id}/0`,
        mimeType: 'image/jpeg',
        size: 10,
      },
    });

    await postsService.publishDue();

    expect(db.post.rows[0]).toMatchObject({
      status: 'FAILED',
      error: expect.stringContaining('interrompida'),
    });
    const deleteAfter = mediaOf(post.id)[0]?.deleteAfter;
    expect(deleteAfter).toBeInstanceOf(Date);
    expect(Number(deleteAfter)).toBeGreaterThan(Date.now());
  });

  it('se o Storage falhar na limpeza, as linhas ficam para a próxima rodada', async () => {
    const { auth } = await createConnectedUser();
    await scheduleWithImages(auth);
    await postsService.publishDue(inFuture(2 * HOUR_MS));
    storage.fail('remove', { times: 1 });

    await expect(postsService.cleanupStoredMedia()).rejects.toThrow();
    expect(db.postMedia.rows).toHaveLength(2);
    expect(db.post.rows[0]).toMatchObject({ status: 'PUBLISHED' });

    expect(await postsService.cleanupStoredMedia()).toBe(2);
    expect(storage.files.size).toBe(0);
  });
});

describe('alterar horário (RF20, UC09)', () => {
  it('muda o horário de um post agendado', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    const newTime = inFuture(5 * HOUR_MS);

    const response = await request(app)
      .patch(`/posts/${postId}/schedule`)
      .set('Authorization', auth)
      .send({ scheduledAt: newTime.toISOString() });

    expect(response.status).toBe(200);
    expect(response.body.post).toMatchObject({
      id: postId,
      status: 'SCHEDULED',
      scheduledAt: newTime.toISOString(),
      mediaStored: true,
    });
    expect(db.post.rows[0]?.scheduledAt).toEqual(newTime);
  });

  it('recusa horário no passado e mantém o anterior (E2)', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    const before = db.post.rows[0]?.scheduledAt;

    const response = await request(app)
      .patch(`/posts/${postId}/schedule`)
      .set('Authorization', auth)
      .send({ scheduledAt: inFuture(-HOUR_MS).toISOString() });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('SCHEDULE_IN_PAST');
    expect(db.post.rows[0]?.scheduledAt).toEqual(before);
  });

  it('exige o novo horário', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);

    const response = await request(app)
      .patch(`/posts/${postId}/schedule`)
      .set('Authorization', auth)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.error.fields.scheduledAt).toBe('Informe a nova data e hora.');
  });

  it('avisa quando a publicação já começou (RN17, E1)', async () => {
    const { user, auth } = await createConnectedUser();
    const post = await createPost(user.id, { status: 'PUBLISHING', scheduledAt: new Date() });

    const response = await request(app)
      .patch(`/posts/${post.id}/schedule`)
      .set('Authorization', auth)
      .send({ scheduledAt: inFuture(HOUR_MS).toISOString() });

    expect(response.status).toBe(409);
    expect(response.body.error.message).toBe(
      'Este post já começou a ser publicado. Atualize o histórico para ver o resultado.',
    );
  });

  it('não mexe em post de outro usuário', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    const other = await createUser('outra@exemplo.com');
    await connectLinkedIn(other.id);

    const response = await request(app)
      .patch(`/posts/${postId}/schedule`)
      .set('Authorization', authHeader(other.id))
      .send({ scheduledAt: inFuture(5 * HOUR_MS).toISOString() });

    expect(response.status).toBe(404);
  });
});

describe('cancelar agendamento (RF21, UC09 A1)', () => {
  it('apaga o post e marca os arquivos para a limpeza (RN18, RN19)', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);

    const response = await request(app).delete(`/posts/${postId}`).set('Authorization', auth);

    expect(response.status).toBe(204);
    expect(db.post.rows).toHaveLength(0);
    expect(db.postMedia.rows).toHaveLength(2);
    for (const media of db.postMedia.rows) {
      expect(media.postId).toBeNull();
      expect(media.deleteAfter).toBeInstanceOf(Date);
    }

    const list = await request(app).get('/posts').set('Authorization', auth);
    expect(list.body.posts).toEqual([]);

    await postsService.cleanupStoredMedia();
    expect(storage.files.size).toBe(0);
    expect(db.postMedia.rows).toHaveLength(0);
  });

  it('o publicador não publica um post cancelado', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    await request(app).delete(`/posts/${postId}`).set('Authorization', auth);

    await postsService.publishDue(inFuture(2 * HOUR_MS));

    expect(linkedin.calls).toHaveLength(0);
  });

  it('avisa quando a publicação já começou e não apaga nada (RN17)', async () => {
    const { user, auth } = await createConnectedUser();
    const post = await createPost(user.id, { status: 'PUBLISHING', scheduledAt: new Date() });

    const response = await request(app).delete(`/posts/${post.id}`).set('Authorization', auth);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('POST_NOT_SCHEDULED');
    expect(db.post.rows).toHaveLength(1);
  });

  it('não apaga post de outro usuário', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    const other = await createUser('outra@exemplo.com');

    const response = await request(app)
      .delete(`/posts/${postId}`)
      .set('Authorization', authHeader(other.id));

    expect(response.status).toBe(404);
    expect(db.post.rows).toHaveLength(1);
    expect(mediaOf(postId).every((media) => media.deleteAfter === null)).toBe(true);
  });
});

describe('reenvio com a mídia guardada (RN20, UC06 A2)', () => {
  async function failedScheduledPost() {
    const { user, auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);
    linkedin.fail('posts.create', 500, { message: 'Erro simulado' }, 1);
    await postsService.publishDue(inFuture(2 * HOUR_MS));
    expect(db.post.rows[0]).toMatchObject({ status: 'FAILED' });
    linkedin.calls.length = 0;
    return { user, auth, postId };
  }

  it('reenvia sem pedir os arquivos e usa os guardados', async () => {
    const { auth, postId } = await failedScheduledPost();

    const response = await request(app).post(`/posts/${postId}/retry`).set('Authorization', auth);

    expect(response.status).toBe(200);
    expect(response.body.post).toMatchObject({ status: 'PUBLISHED', mediaStored: false });
    const uploads = linkedin.callsTo('images.upload').map((call) => call.body);
    expect(uploads).toEqual(expect.arrayContaining([{ bytes: 1000 }, { bytes: 2000 }]));
    for (const media of mediaOf(postId)) {
      expect((media.deleteAfter as Date).getTime()).toBeLessThanOrEqual(Date.now());
    }
  });

  it('se falhar de novo, renova os 7 dias e continua sem pedir os arquivos', async () => {
    const { auth, postId } = await failedScheduledPost();
    linkedin.fail('posts.create', 500, { message: 'Erro simulado' }, 1);

    const response = await request(app).post(`/posts/${postId}/retry`).set('Authorization', auth);

    expect(response.status).toBe(200);
    expect(response.body.post).toMatchObject({ status: 'FAILED', mediaStored: true });
  });

  it('depois dos 7 dias, pede os arquivos de novo (RN08)', async () => {
    const { auth, postId } = await failedScheduledPost();
    for (const media of mediaOf(postId)) media.deleteAfter = new Date(Date.now() - MINUTE_MS);

    const response = await request(app).post(`/posts/${postId}/retry`).set('Authorization', auth);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('MEDIA_REQUIRED');
  });

  it('se o bucket não responder, o post continua Falhou', async () => {
    const { auth, postId } = await failedScheduledPost();
    storage.fail('download', { times: 1 });

    const response = await request(app).post(`/posts/${postId}/retry`).set('Authorization', auth);

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('STORAGE_UNAVAILABLE');
    expect(db.post.rows[0]).toMatchObject({ status: 'FAILED' });
    expect(linkedin.calls).toHaveLength(0);
  });

  it('não reenvia um post que ainda está agendado', async () => {
    const { auth } = await createConnectedUser();
    const postId = await scheduleWithImages(auth);

    const response = await request(app).post(`/posts/${postId}/retry`).set('Authorization', auth);

    expect(response.status).toBe(409);
    expect(response.body.error).toMatchObject({
      code: 'POST_NOT_RETRYABLE',
      message: 'Este post ainda está agendado e vai ser publicado no horário marcado.',
    });
  });
});
