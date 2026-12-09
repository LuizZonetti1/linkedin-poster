import { prisma } from '../data/prisma';
import type { MediaType, Prisma } from '../generated/prisma/client';
import { escapeCommentary } from '../lib/escapeCommentary';
import { detectFileFormat, type FileFormat } from '../lib/fileSignature';
import { LinkedInApiError, linkedinClient, linkedinPostUrl } from '../lib/linkedinClient';
import { describeError, logger } from '../lib/logger';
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

function toResponse(post: PostRow) {
  return {
    ...post,
    postUrl: post.linkedinPostUrn ? linkedinPostUrl(post.linkedinPostUrn) : null,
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
 * UC04 passos 8-10 (e UC06 passo 3). O post já está em PUBLISHING. Termina em
 * PUBLISHED com o URN, ou em FAILED com o motivo (RN13, RN14, RNF13).
 */
async function publish(userId: string, post: PostRow, credential: Credential, files: MediaFile[]) {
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
    const failed = await prisma.post.update({
      where: { id: post.id },
      data: { status: 'FAILED', error: failureReason(error) },
      select: postSelect,
    });
    return toResponse(failed);
  }

  // Fora do catch: se gravar o sucesso falhar, o post não pode virar FAILED (já está
  // no LinkedIn). Ele fica PUBLISHING e depois é liberado como interrompido.
  const published = await prisma.post.update({
    where: { id: post.id },
    data: { status: 'PUBLISHED', linkedinPostUrn: urn, publishedAt: new Date(), error: null },
    select: postSelect,
  });
  return toResponse(published);
}

export const postsService = {
  /**
   * Publicações que ficaram em PUBLISHING por tempo demais foram interrompidas.
   * Viram FAILED para não travar o usuário (RN07) e poderem ser reenviadas.
   */
  async releaseStalePublishing(userId: string) {
    await prisma.post.updateMany({
      where: {
        userId,
        status: 'PUBLISHING',
        updatedAt: { lt: new Date(Date.now() - STALE_PUBLISHING_MS) },
      },
      data: {
        status: 'FAILED',
        error:
          'A publicação foi interrompida antes de terminar. Confira no LinkedIn se o post saiu antes de tentar de novo.',
      },
    });
  },

  /** UC04: cria o post em PUBLISHING e publica no LinkedIn. */
  async create(userId: string, input: CreatePostInput, files: MediaFile[] = []) {
    // RN03: arquivos ou link, não os dois
    if (files.length > 0 && input.linkUrl) {
      const message = 'Um post tem arquivos ou um link, não os dois. Escolha um deles.';
      throw new AppError('VALIDATION_ERROR', message, 400, { linkUrl: message });
    }
    const mediaType = mediaTypeOfFiles(files);

    // RN06 / E3: sem conexão válida, nada é criado e o texto continua na tela
    const credential = await linkedinService.getActiveCredential(userId);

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

    return publish(userId, post, credential, files);
  },

  /** UC05: histórico do mais recente ao mais antigo, só do próprio usuário. */
  async list(userId: string) {
    await this.releaseStalePublishing(userId);

    const posts = await prisma.post.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: postSelect,
    });
    return posts.map(toResponse);
  },

  /** UC06: reenvia um post FAILED (RN08), voltando-o para PUBLISHING (RN13). */
  async retry(userId: string, postId: string, files: MediaFile[] = []) {
    await this.releaseStalePublishing(userId);

    const post = await prisma.post.findFirst({
      where: { id: postId, userId },
      select: postSelect,
    });

    if (!post) throw new AppError('POST_NOT_FOUND', 'Post não encontrado.', 404);
    if (post.status === 'PUBLISHING') throw postInProgress();
    if (post.status !== 'FAILED') {
      throw new AppError(
        'POST_NOT_RETRYABLE',
        'Só posts com falha podem ser enviados de novo. Este já foi publicado.',
        409,
      );
    }

    // RN08: a mídia não é guardada; os mesmos arquivos têm que vir de novo
    if (post.mediaType) {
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
    } else if (files.length > 0) {
      const message = 'Este post não tinha arquivo anexado.';
      throw new AppError('MEDIA_TYPE_MISMATCH', message, 400, { file: message });
    }

    const credential = await linkedinService.getActiveCredential(userId);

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

    return publish(userId, { ...post, status: 'PUBLISHING', error: null }, credential, files);
  },
};
