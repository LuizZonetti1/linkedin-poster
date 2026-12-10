import { randomUUID } from 'node:crypto';
import { prisma } from '../data/prisma';
import type { MediaType, Prisma } from '../generated/prisma/client';
import { escapeCommentary } from '../lib/escapeCommentary';
import { detectFileFormat, type FileFormat } from '../lib/fileSignature';
import { LinkedInApiError, linkedinClient, linkedinPostUrl } from '../lib/linkedinClient';
import { describeError, logger } from '../lib/logger';
import { StorageError, storageClient } from '../lib/storageClient';
import { timing } from '../lib/timing';
import { type CreatePostInput, composePostText } from '../schemes/postSchemes';
import { AppError } from '../types/AppError';
import type { LinkedInPostBody, LinkedInPostContent } from '../types/linkedin';
import { linkedinService } from './linkedinService';

/** Arquivo recebido pelo multer, em memória. */
export type MediaFile = { buffer: Buffer; mimetype: string; size: number };

type Credential = { accessToken: string; authorUrn: string };

/** PUBLISHING mais antigo que isto é uma publicação interrompida (queda da API, timeout). */
export const STALE_PUBLISHING_MS = 10 * 60 * 1000;

/**
 * Logo após o upload a mídia pode ficar em processamento, e o LinkedIn recusa o post.
 * O escopo w_member_social não permite consultar o status da mídia, então tentamos
 * criar o post de novo depois destas esperas.
 */
export const MEDIA_NOT_READY_RETRY_DELAYS_MS = [2_000, 4_000];
const MEDIA_NOT_READY_STATUSES = [400, 409, 422];

/** Quantas imagens vão ao LinkedIn ao mesmo tempo num post com várias. */
export const IMAGE_UPLOAD_CONCURRENCY = 4;

/** RN19/RN20: depois de uma falha, os arquivos agendados ficam guardados por 7 dias. */
export const STORED_MEDIA_RETENTION_MS = 7 * 24 * 60 * 60 * 1000;

/** Quantos posts vencidos uma rodada do publicador trata, um por vez (memória). */
export const DUE_POSTS_PER_ROUND = 10;

/** Quantos arquivos a limpeza apaga do bucket por rodada. */
export const CLEANUP_BATCH_SIZE = 100;

const postSelect = {
  id: true,
  text: true,
  mediaType: true,
  mediaCount: true,
  linkUrl: true,
  visibility: true,
  status: true,
  linkedinPostUrn: true,
  error: true,
  createdAt: true,
  publishedAt: true,
  scheduledAt: true,
} satisfies Prisma.PostSelect;

type PostRow = Prisma.PostGetPayload<{ select: typeof postSelect }>;

const MIME_FORMAT: Record<string, FileFormat> = {
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
};

/** "uma imagem", "3 imagens" ou "um vídeo", para as mensagens de reenvio. */
function mediaLabel(mediaType: MediaType, count: number) {
  if (mediaType === 'VIDEO') return 'um vídeo';
  return count > 1 ? `${count} imagens` : 'uma imagem';
}

const STAGE: Record<string, string> = {
  'images.initializeUpload': 'ao enviar a imagem',
  'images.upload': 'ao enviar a imagem',
  'videos.initializeUpload': 'ao enviar o vídeo',
  'videos.uploadPart': 'ao enviar o vídeo',
  'videos.finalizeUpload': 'ao enviar o vídeo',
  'posts.create': 'ao criar o post',
};

/**
 * `mediaStored`: os arquivos do post ainda estão no bucket, então o reenvio não
 * os pede de novo (RN20).
 */
function toResponse(post: PostRow, mediaStored = false) {
  return {
    ...post,
    postUrl: post.linkedinPostUrn ? linkedinPostUrl(post.linkedinPostUrn) : null,
    mediaStored,
  };
}

export type PostResponse = ReturnType<typeof toResponse>;

function postInProgress() {
  return new AppError(
    'POST_IN_PROGRESS',
    'Já existe um post sendo publicado. Aguarde terminar antes de enviar outro.',
    409,
  );
}

/** RN17: só um post SCHEDULED pode ter o horário alterado ou ser cancelado. */
function postNotScheduled(status: PostRow['status']) {
  const message =
    status === 'PUBLISHING'
      ? 'Este post já começou a ser publicado. Atualize o histórico para ver o resultado.'
      : 'Só posts agendados podem ter o horário alterado ou ser cancelados.';
  return new AppError('POST_NOT_SCHEDULED', message, 409);
}

function storageUnavailable(action: string) {
  return new AppError(
    'STORAGE_UNAVAILABLE',
    `Não deu para ${action} os arquivos agora. Tente de novo em alguns minutos.`,
    503,
  );
}

// Datas nas mensagens: dd/mm/aaaa às hh:mm, no fuso de Brasília (requisitos, 7.1)
const brasiliaDate = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const brasiliaTime = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  hour: '2-digit',
  minute: '2-digit',
});

function formatBrasilia(date: Date) {
  return `${brasiliaDate.format(date)} às ${brasiliaTime.format(date)}`;
}

/** RN15: horário no futuro e antes do fim da conexão com o LinkedIn. */
function assertScheduleTime(scheduledAt: Date, connectionExpiresAt: Date, now = new Date()) {
  if (scheduledAt.getTime() <= now.getTime()) {
    const message = 'Escolha um horário no futuro para agendar.';
    throw new AppError('SCHEDULE_IN_PAST', message, 400, { scheduledAt: message });
  }
  if (scheduledAt.getTime() >= connectionExpiresAt.getTime()) {
    const message = `A conexão com o LinkedIn vale até ${formatBrasilia(connectionExpiresAt)}. Escolha um horário antes disso ou reconecte a conta.`;
    throw new AppError('SCHEDULE_AFTER_EXPIRY', message, 400, { scheduledAt: message });
  }
}

/** Arquivo guardado que ainda serve para publicar: em uso ou dentro dos 7 dias (RN19). */
function storedMediaWhere(now: Date) {
  return { OR: [{ deleteAfter: null }, { deleteAfter: { gt: now } }] };
}

/** Ids dos posts (do usuário) que ainda têm os arquivos no bucket (RN20). */
async function postIdsWithStoredMedia(userId: string, postIds: string[], now = new Date()) {
  if (postIds.length === 0) return new Set<string>();
  const rows = await prisma.postMedia.findMany({
    where: { userId, postId: { in: postIds }, ...storedMediaWhere(now) },
    select: { postId: true },
  });
  return new Set(rows.map((row) => row.postId).filter((id): id is string => id !== null));
}

/** RN19: marca os arquivos do post para a limpeza apagar a partir de `deleteAfter`. */
async function scheduleMediaDeletion(postIds: string[], deleteAfter: Date) {
  if (postIds.length === 0) return;
  await prisma.postMedia.updateMany({ where: { postId: { in: postIds } }, data: { deleteAfter } });
}

/** RN20: depois de uma falha, guarda os arquivos por mais 7 dias para o reenvio. */
function keepMediaForRetry(postId: string, now = new Date()) {
  return scheduleMediaDeletion([postId], new Date(now.getTime() + STORED_MEDIA_RETENTION_MS));
}

/**
 * Baixa do bucket os arquivos guardados do post, na ordem do post. Falha se
 * faltar algum: publicar só parte das imagens seria pior que não publicar.
 */
async function loadStoredMedia(post: PostRow, now = new Date()): Promise<MediaFile[]> {
  const rows = await prisma.postMedia.findMany({
    where: { postId: post.id, ...storedMediaWhere(now) },
    orderBy: { position: 'asc' },
    select: { storageKey: true, mimeType: true, size: true },
  });
  if (rows.length !== post.mediaCount) {
    throw new StorageError('storage.download', 404, 'Arquivos guardados incompletos.');
  }
  const files: MediaFile[] = [];
  for (const row of rows) {
    files.push({
      buffer: await storageClient.download(row.storageKey),
      mimetype: row.mimeType,
      size: row.size,
    });
  }
  return files;
}

/** Apaga direto o que subiu ao bucket num agendamento que não chegou ao banco. */
async function discardUploads(keys: string[]) {
  try {
    await storageClient.remove(keys);
  } catch (error) {
    logger.error('Arquivos órfãos no bucket após agendamento com falha', {
      files: keys.length,
      error: describeError(error),
    });
  }
}

/** Violação de índice único: P2002 no Prisma, 23505 direto do Postgres. */
function isUniqueViolation(error: unknown) {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'P2002' || code === '23505';
}

/** RN04: confere o conteúdo real do arquivo e devolve o tipo de mídia. */
function mediaTypeOf(file: MediaFile): MediaType {
  const format = detectFileFormat(file.buffer);
  if (!format || format !== MIME_FORMAT[file.mimetype]) {
    const message = 'O conteúdo do arquivo não é uma imagem JPG, PNG ou GIF nem um vídeo MP4.';
    throw new AppError('UNSUPPORTED_FILE_TYPE', message, 415, { file: message });
  }
  return format === 'mp4' ? 'VIDEO' : 'IMAGE';
}

/**
 * RN03 e RN04: confere cada arquivo e devolve o tipo de mídia do post, ou null sem
 * arquivo. O limite de 20 arquivos já foi aplicado no upload.
 */
function mediaTypeOfFiles(files: MediaFile[]): MediaType | null {
  const types = files.map(mediaTypeOf);
  if (types.length > 1 && types.includes('VIDEO')) {
    const message = 'Um vídeo vai sozinho no post. Escolha um vídeo ou até 20 imagens.';
    throw new AppError('VALIDATION_ERROR', message, 400, { file: message });
  }
  return types[0] ?? null;
}

/** RN14: motivo da falha em português, dizendo o que fazer (RNF11). */
function failureReason(error: unknown) {
  if (!(error instanceof LinkedInApiError)) {
    return 'Erro inesperado ao publicar. Tente novamente.';
  }
  const stage = STAGE[error.operation] ?? 'na publicação';

  if (error.status === 0) {
    return `O LinkedIn não respondeu ${stage}. Tente novamente em alguns minutos.`;
  }
  if (error.status === 401) return 'Conexão com o LinkedIn expirou. Reconecte para publicar.';
  if (error.status === 403) {
    return 'O LinkedIn negou a permissão para publicar. Reconecte a conta e autorize a publicação.';
  }
  if (error.status === 429) {
    return 'O LinkedIn limitou as publicações por agora. Tente novamente mais tarde.';
  }
  if (error.status >= 500) {
    return `O LinkedIn ficou instável ${stage} (erro ${error.status}). Tente novamente em alguns minutos.`;
  }
  return `O LinkedIn recusou o post ${stage} (erro ${error.status}: ${error.message}).`;
}

async function uploadImage(credential: Credential, file: MediaFile) {
  const { accessToken, authorUrn } = credential;
  const { uploadUrl, image } = await linkedinClient.initializeImageUpload(accessToken, authorUrn);
  await linkedinClient.uploadImage(accessToken, uploadUrl, file.buffer);
  return image;
}

/**
 * Envia as imagens algumas por vez e devolve os URNs na ordem dos arquivos, que é
 * a ordem em que aparecem no post. Se uma falha, as seguintes não começam.
 */
async function uploadImages(credential: Credential, files: MediaFile[]) {
  const urns: string[] = new Array(files.length);
  let next = 0;
  let failed = false;

  async function worker() {
    while (!failed && next < files.length) {
      const index = next;
      next += 1;
      try {
        urns[index] = await uploadImage(credential, files[index]);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  }

  const workers = Math.min(IMAGE_UPLOAD_CONCURRENCY, files.length);
  await Promise.all(Array.from({ length: workers }, worker));
  return urns;
}

async function uploadVideo(credential: Credential, file: MediaFile) {
  const { accessToken, authorUrn } = credential;
  const { video, uploadToken, uploadInstructions } = await linkedinClient.initializeVideoUpload(
    accessToken,
    authorUrn,
    file.size,
  );
  // As partes vão em ordem; o finalizeUpload exige os ETags na mesma ordem.
  const uploadedPartIds: string[] = [];
  for (const instruction of uploadInstructions) {
    const chunk = file.buffer.subarray(instruction.firstByte, instruction.lastByte + 1);
    uploadedPartIds.push(await linkedinClient.uploadVideoPart(instruction, chunk));
  }
  await linkedinClient.finalizeVideoUpload(accessToken, { video, uploadToken, uploadedPartIds });
  return video;
}

/** Envia a mídia ao LinkedIn e monta o `content` do post. */
async function uploadContent(
  credential: Credential,
  mediaType: MediaType,
  files: MediaFile[],
): Promise<LinkedInPostContent> {
  if (mediaType === 'VIDEO') return { media: { id: await uploadVideo(credential, files[0]) } };

  const images = await uploadImages(credential, files);
  if (images.length === 1) return { media: { id: images[0] } };
  return { multiImage: { images: images.map((id) => ({ id })) } };
}

async function createPostWithRetry(accessToken: string, body: LinkedInPostBody) {
  const hasMedia = Boolean(body.content);

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await linkedinClient.createPost(accessToken, body);
    } catch (error) {
      const delay = MEDIA_NOT_READY_RETRY_DELAYS_MS[attempt];
      const mediaMayBeProcessing =
        hasMedia &&
        error instanceof LinkedInApiError &&
        MEDIA_NOT_READY_STATUSES.includes(error.status);

      if (!mediaMayBeProcessing || delay === undefined) throw error;
      await timing.sleep(delay);
    }
  }
}

/**
 * UC04 passos 8-10 (e UC06 passo 3, UC08 passo 6). O post já está em PUBLISHING.
 * Termina em PUBLISHED com o URN, ou em FAILED com o motivo (RN13, RN14, RNF13).
 */
async function publish(
  userId: string,
  post: PostRow,
  credential: Credential,
  files: MediaFile[],
): Promise<PostRow> {
  let urn: string;

  try {
    const content =
      files.length > 0 && post.mediaType
        ? await uploadContent(credential, post.mediaType, files)
        : undefined;

    urn = await createPostWithRetry(credential.accessToken, {
      author: credential.authorUrn,
      commentary: escapeCommentary(composePostText(post.text, post.linkUrl)),
      visibility: post.visibility,
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      ...(content && { content }),
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    });
  } catch (error) {
    if (!(error instanceof LinkedInApiError)) {
      logger.error('Erro inesperado ao publicar', { postId: post.id, error: describeError(error) });
    }
    if (error instanceof LinkedInApiError && error.status === 401) {
      // O LinkedIn recusou o token antes do prazo: o status passa a mostrar EXPIRED.
      await linkedinService.markCredentialExpired(userId);
    }
    return prisma.post.update({
      where: { id: post.id },
      data: { status: 'FAILED', error: failureReason(error) },
      select: postSelect,
    });
  }

  // Fora do catch: se gravar o sucesso falhar, o post não pode virar FAILED (já está
  // no LinkedIn). Ele fica PUBLISHING e depois é liberado como interrompido.
  return prisma.post.update({
    where: { id: post.id },
    data: { status: 'PUBLISHED', linkedinPostUrn: urn, publishedAt: new Date(), error: null },
    select: postSelect,
  });
}

/** Motivo de falha quando nem chegamos ao LinkedIn (conexão vencida, bucket fora). */
function preparationFailureReason(error: unknown) {
  if (error instanceof AppError) return error.message;
  if (error instanceof StorageError) {
    return 'Não deu para buscar os arquivos guardados do post. Tente novamente em alguns minutos.';
  }
  return 'Erro inesperado ao publicar. Tente novamente.';
}

type ScheduledOutcome = 'published' | 'failed' | 'postponed' | 'skipped';

/**
 * UC08 passo 6: publica um post agendado cujo horário chegou. A troca
 * SCHEDULED → PUBLISHING é condicional, então duas rodadas, uma alteração ou um
 * cancelamento ao mesmo tempo nunca publicam o post duas vezes (RNF24).
 */
async function publishScheduled(post: PostRow & { userId: string }): Promise<ScheduledOutcome> {
  let claimed: number;
  try {
    ({ count: claimed } = await prisma.post.updateMany({
      where: { id: post.id, status: 'SCHEDULED' },
      data: { status: 'PUBLISHING', error: null },
    }));
  } catch (error) {
    // RN07: o usuário está publicando outro post agora; este sai na próxima rodada
    if (isUniqueViolation(error)) return 'postponed';
    throw error;
  }
  if (claimed === 0) return 'skipped';

  const { userId, ...row } = post;
  const publishing: PostRow = { ...row, status: 'PUBLISHING', error: null };

  let credential: Credential;
  let files: MediaFile[];
  try {
    credential = await linkedinService.getActiveCredential(userId);
    files = post.mediaType ? await loadStoredMedia(publishing) : [];
  } catch (error) {
    if (!(error instanceof AppError) && !(error instanceof StorageError)) {
      logger.error('Erro ao preparar post agendado', {
        postId: post.id,
        error: describeError(error),
      });
    }
    await prisma.post.update({
      where: { id: post.id },
      data: { status: 'FAILED', error: preparationFailureReason(error) },
    });
    await keepMediaForRetry(post.id);
    return 'failed';
  }

  const result = await publish(userId, publishing, credential, files);
  if (result.status === 'PUBLISHED') {
    await scheduleMediaDeletion([post.id], new Date());
    return 'published';
  }
  await keepMediaForRetry(post.id);
  return 'failed';
}

export const postsService = {
  /**
   * Publicações que ficaram em PUBLISHING por tempo demais foram interrompidas.
   * Viram FAILED para não travar o usuário (RN07) e poderem ser reenviadas. Sem
   * `userId`, vale para todos: é o publicador, que não atende requisição.
   */
  async releaseStalePublishing(userId?: string) {
    const stale = await prisma.post.findMany({
      where: {
        ...(userId && { userId }),
        status: 'PUBLISHING',
        updatedAt: { lt: new Date(Date.now() - STALE_PUBLISHING_MS) },
      },
      select: { id: true },
    });
    if (stale.length === 0) return;

    const ids = stale.map((post) => post.id);
    await prisma.post.updateMany({
      where: { id: { in: ids }, status: 'PUBLISHING' },
      data: {
        status: 'FAILED',
        error:
          'A publicação foi interrompida antes de terminar. Confira no LinkedIn se o post saiu antes de tentar de novo.',
      },
    });
    // RN20: se era um agendado, os arquivos ficam para o reenvio
    await scheduleMediaDeletion(ids, new Date(Date.now() + STORED_MEDIA_RETENTION_MS));
  },

  /** UC04: cria o post em PUBLISHING e publica no LinkedIn. Com horário, agenda (UC08). */
  async create(userId: string, input: CreatePostInput, files: MediaFile[] = []) {
    // RN03: arquivos ou link, não os dois
    if (files.length > 0 && input.linkUrl) {
      const message = 'Um post tem arquivos ou um link, não os dois. Escolha um deles.';
      throw new AppError('VALIDATION_ERROR', message, 400, { linkUrl: message });
    }
    const mediaType = mediaTypeOfFiles(files);

    // RN06 / E3: sem conexão válida, nada é criado e o texto continua na tela
    const credential = await linkedinService.getActiveCredential(userId);

    if (input.scheduledAt) {
      return this.schedule(
        userId,
        input,
        input.scheduledAt,
        mediaType,
        files,
        credential.expiresAt,
      );
    }

    await this.releaseStalePublishing(userId);

    let post: PostRow;
    try {
      post = await prisma.post.create({
        data: {
          userId,
          text: input.text,
          linkUrl: input.linkUrl ?? null,
          mediaType,
          mediaCount: files.length,
          visibility: input.visibility,
          status: 'PUBLISHING',
        },
        select: postSelect,
      });
    } catch (error) {
      // RN07: o índice único parcial impede um segundo post em PUBLISHING
      if (isUniqueViolation(error)) throw postInProgress();
      throw error;
    }

    return toResponse(await publish(userId, post, credential, files));
  },

  /**
   * UC08 passo 4: guarda os arquivos no bucket (RN19) e registra o post como
   * SCHEDULED. Nada vai ao LinkedIn agora. Se algo falhar no meio, apaga o que
   * já tinha subido: nenhum arquivo fica sem dono (E3).
   */
  async schedule(
    userId: string,
    input: CreatePostInput,
    scheduledAt: Date,
    mediaType: MediaType | null,
    files: MediaFile[],
    connectionExpiresAt: Date,
  ) {
    assertScheduleTime(scheduledAt, connectionExpiresAt);

    const postId = randomUUID();
    const keys = files.map((_, position) => `${userId}/${postId}/${position}`);
    const uploaded: string[] = [];

    try {
      for (const [position, file] of files.entries()) {
        const key = keys[position] as string;
        await storageClient.upload(key, file.buffer, file.mimetype);
        uploaded.push(key);
      }

      const post = await prisma.$transaction(async (tx) => {
        const created = await tx.post.create({
          data: {
            id: postId,
            userId,
            text: input.text,
            linkUrl: input.linkUrl ?? null,
            mediaType,
            mediaCount: files.length,
            visibility: input.visibility,
            status: 'SCHEDULED',
            scheduledAt,
          },
          select: postSelect,
        });
        if (files.length > 0) {
          await tx.postMedia.createMany({
            data: files.map((file, position) => ({
              postId,
              userId,
              position,
              storageKey: keys[position] as string,
              mimeType: file.mimetype,
              size: file.size,
            })),
          });
        }
        return created;
      });

      return toResponse(post, files.length > 0);
    } catch (error) {
      await discardUploads(uploaded);
      if (error instanceof StorageError) throw storageUnavailable('guardar');
      throw error;
    }
  },

  /** UC05: histórico do mais recente ao mais antigo, só do próprio usuário. */
  async list(userId: string) {
    await this.releaseStalePublishing(userId);

    const posts = await prisma.post.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: postSelect,
    });
    const stored = await postIdsWithStoredMedia(
      userId,
      posts.filter((post) => post.mediaType).map((post) => post.id),
    );
    return posts.map((post) => toResponse(post, stored.has(post.id)));
  },

  /**
   * UC06: reenvia um post FAILED, voltando-o para PUBLISHING (RN13). Se os arquivos
   * ainda estão no bucket, usa os guardados (RN20); senão, pede de novo (RN08).
   */
  async retry(userId: string, postId: string, files: MediaFile[] = []) {
    await this.releaseStalePublishing(userId);

    const post = await prisma.post.findFirst({
      where: { id: postId, userId },
      select: postSelect,
    });

    if (!post) throw new AppError('POST_NOT_FOUND', 'Post não encontrado.', 404);
    if (post.status === 'PUBLISHING') throw postInProgress();
    if (post.status !== 'FAILED') {
      const message =
        post.status === 'SCHEDULED'
          ? 'Este post ainda está agendado e vai ser publicado no horário marcado.'
          : 'Só posts com falha podem ser enviados de novo. Este já foi publicado.';
      throw new AppError('POST_NOT_RETRYABLE', message, 409);
    }

    const hasStoredMedia =
      post.mediaType !== null && (await postIdsWithStoredMedia(userId, [post.id])).has(post.id);

    if (post.mediaType && !hasStoredMedia) {
      // RN08: a mídia não está guardada; os mesmos arquivos têm que vir de novo
      const label = mediaLabel(post.mediaType, post.mediaCount);
      const several = post.mediaCount > 1;

      if (files.length === 0) {
        const message = `Este post tinha ${label}. Anexe ${several ? 'os arquivos' : 'o arquivo'} de novo para reenviar.`;
        throw new AppError('MEDIA_REQUIRED', message, 400, { file: message });
      }
      if (mediaTypeOfFiles(files) !== post.mediaType) {
        const message = `Este post tinha ${label}. Anexe ${several ? 'arquivos' : 'um arquivo'} do mesmo tipo.`;
        throw new AppError('MEDIA_TYPE_MISMATCH', message, 400, { file: message });
      }
      if (files.length !== post.mediaCount) {
        const message = `Este post tinha ${label}. Anexe ${several ? `as ${post.mediaCount}` : 'só ela'} de novo para reenviar.`;
        throw new AppError('MEDIA_COUNT_MISMATCH', message, 400, { file: message });
      }
    } else if (!post.mediaType && files.length > 0) {
      const message = 'Este post não tinha arquivo anexado.';
      throw new AppError('MEDIA_TYPE_MISMATCH', message, 400, { file: message });
    }

    const credential = await linkedinService.getActiveCredential(userId);

    // RN20: baixa antes de mudar o status; se o bucket falhar, o post continua FAILED
    let media = files;
    if (hasStoredMedia) {
      try {
        media = await loadStoredMedia(post);
      } catch (error) {
        if (error instanceof StorageError) throw storageUnavailable('buscar');
        throw error;
      }
    }

    // RN07: só um reenvio passa; um clique duplo encontra o post já em PUBLISHING
    let count: number;
    try {
      ({ count } = await prisma.post.updateMany({
        where: { id: postId, userId, status: 'FAILED' },
        data: { status: 'PUBLISHING', error: null },
      }));
    } catch (error) {
      if (isUniqueViolation(error)) throw postInProgress();
      throw error;
    }
    if (count === 0) throw postInProgress();

    const result = await publish(
      userId,
      { ...post, status: 'PUBLISHING', error: null },
      credential,
      media,
    );

    if (!hasStoredMedia) return toResponse(result);
    if (result.status === 'PUBLISHED') {
      await scheduleMediaDeletion([post.id], new Date());
      return toResponse(result);
    }
    await keepMediaForRetry(post.id);
    return toResponse(result, true);
  },

  /** RF20 / UC09: muda o horário de um post que ainda está SCHEDULED (RN15, RN17). */
  async reschedule(userId: string, postId: string, scheduledAt: Date) {
    const post = await prisma.post.findFirst({
      where: { id: postId, userId },
      select: postSelect,
    });
    if (!post) throw new AppError('POST_NOT_FOUND', 'Post não encontrado.', 404);
    if (post.status !== 'SCHEDULED') throw postNotScheduled(post.status);

    const credential = await linkedinService.getActiveCredential(userId);
    assertScheduleTime(scheduledAt, credential.expiresAt);

    // Condicional: se o publicador pegou o post neste meio-tempo, nada muda (RN17)
    const { count } = await prisma.post.updateMany({
      where: { id: postId, userId, status: 'SCHEDULED' },
      data: { scheduledAt },
    });
    if (count === 0) throw postNotScheduled('PUBLISHING');

    return toResponse({ ...post, scheduledAt }, post.mediaType !== null);
  },

  /**
   * RF21 / UC09 A1: cancela um post SCHEDULED. O post some do histórico (RN18) e
   * os arquivos ficam marcados para a limpeza do publicador apagar (RN19).
   */
  async cancel(userId: string, postId: string) {
    const post = await prisma.post.findFirst({
      where: { id: postId, userId },
      select: { status: true },
    });
    if (!post) throw new AppError('POST_NOT_FOUND', 'Post não encontrado.', 404);
    if (post.status !== 'SCHEDULED') throw postNotScheduled(post.status);

    await prisma.$transaction(async (tx) => {
      // Antes de apagar: com o onDelete SetNull, depois o postId vira null
      const media = await tx.postMedia.findMany({ where: { postId }, select: { id: true } });

      const { count } = await tx.post.deleteMany({
        where: { id: postId, userId, status: 'SCHEDULED' },
      });
      if (count === 0) throw postNotScheduled('PUBLISHING');

      if (media.length > 0) {
        await tx.postMedia.updateMany({
          where: { id: { in: media.map((item) => item.id) } },
          data: { deleteAfter: new Date() },
        });
      }
    });
  },

  /**
   * Uma rodada do publicador (UC08 passo 6): publica, um por vez, os posts
   * SCHEDULED cujo horário chegou. É a única consulta que passa por todos os
   * usuários: não há requisição, e o `userId` vem da própria linha do post.
   */
  async publishDue(now = new Date()) {
    await this.releaseStalePublishing();

    const due = await prisma.post.findMany({
      where: { status: 'SCHEDULED', scheduledAt: { lte: now } },
      orderBy: { scheduledAt: 'asc' },
      take: DUE_POSTS_PER_ROUND,
      select: { ...postSelect, userId: true },
    });

    const outcomes: Record<ScheduledOutcome, number> = {
      published: 0,
      failed: 0,
      postponed: 0,
      skipped: 0,
    };
    for (const post of due) {
      outcomes[await publishScheduled(post)] += 1;
    }
    return outcomes;
  },

  /**
   * RN19: apaga do bucket os arquivos com `deleteAfter` vencido e depois as linhas
   * deles. Se o Storage falhar, as linhas ficam e a próxima rodada tenta de novo.
   */
  async cleanupStoredMedia(now = new Date()) {
    const expired = await prisma.postMedia.findMany({
      where: { deleteAfter: { lte: now } },
      orderBy: { deleteAfter: 'asc' },
      take: CLEANUP_BATCH_SIZE,
      select: { id: true, storageKey: true },
    });
    if (expired.length === 0) return 0;

    await storageClient.remove(expired.map((media) => media.storageKey));
    await prisma.postMedia.deleteMany({
      where: { id: { in: expired.map((media) => media.id) } },
    });
    return expired.length;
  },
};
