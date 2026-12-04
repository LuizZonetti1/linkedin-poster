import { api } from '../lib/api';
import type { CreatePostInput, Post } from '../types/post';

/** Progresso do envio do arquivo para a API, de 0 a 1. */
type UploadProgress = (fraction: number) => void;

function progressHandler(onProgress?: UploadProgress) {
  if (!onProgress) return undefined;
  return ({ loaded, total }: { loaded: number; total?: number }) => {
    if (total) onProgress(Math.min(1, loaded / total));
  };
}

export const postsService = {
  /**
   * UC04. A API responde 201 com o post já como PUBLISHED ou FAILED (com o motivo
   * em `error`). Erros antes de criar o post (validação, LinkedIn desconectado,
   * outro post publicando) chegam como erro HTTP.
   */
  async create(input: CreatePostInput, onProgress?: UploadProgress) {
    const form = new FormData();
    form.append('text', input.text);
    form.append('visibility', input.visibility);
    if (input.linkUrl) form.append('linkUrl', input.linkUrl);
    if (input.file) form.append('file', input.file);

    const { data } = await api.post<{ post: Post }>('/posts', form, {
      onUploadProgress: progressHandler(onProgress),
    });
    return data.post;
  },

  /** UC05: mais recentes primeiro. */
  async list() {
    const { data } = await api.get<{ posts: Post[] }>('/posts');
    return data.posts;
  },

  /** UC06. Se o post tinha imagem ou vídeo, o arquivo vai de novo (RN08). */
  async retry(id: string, file?: File, onProgress?: UploadProgress) {
    const form = new FormData();
    if (file) form.append('file', file);

    const { data } = await api.post<{ post: Post }>(`/posts/${id}/retry`, form, {
      onUploadProgress: progressHandler(onProgress),
    });
    return data.post;
  },
};
