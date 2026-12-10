import { api } from '../lib/api';
import type { CreatePostInput, Post } from '../types/post';

/** Progresso do envio dos arquivos para a API, de 0 a 1. */
type UploadProgress = (fraction: number) => void;

function progressHandler(onProgress?: UploadProgress) {
  if (!onProgress) return undefined;
  return ({ loaded, total }: { loaded: number; total?: number }) => {
    if (total) onProgress(Math.min(1, loaded / total));
  };
}

/** Cada arquivo vai num campo `file` repetido, na ordem em que aparece no post. */
function appendFiles(form: FormData, files: File[] = []) {
  for (const file of files) form.append('file', file);
}

export const postsService = {
  /**
   * UC04. A API responde 201 com o post já como PUBLISHED ou FAILED (com o motivo
   * em `error`), ou SCHEDULED quando vai `scheduledAt` (UC08). Erros antes de criar
   * o post (validação, LinkedIn desconectado, outro post publicando) chegam como
   * erro HTTP.
   */
  async create(input: CreatePostInput, onProgress?: UploadProgress) {
    const form = new FormData();
    form.append('text', input.text);
    form.append('visibility', input.visibility);
    if (input.linkUrl) form.append('linkUrl', input.linkUrl);
    if (input.scheduledAt) form.append('scheduledAt', input.scheduledAt);
    appendFiles(form, input.files);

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

  /** RF20 / UC09: novo horário (ISO 8601 com fuso) de um post agendado. */
  async reschedule(id: string, scheduledAt: string) {
    const { data } = await api.patch<{ post: Post }>(`/posts/${id}/schedule`, { scheduledAt });
    return data.post;
  },

  /** RF21 / UC09 A1: cancela um post agendado; ele some do histórico (RN18). */
  async cancel(id: string) {
    await api.delete(`/posts/${id}`);
  },

  /**
   * UC06. Se o post tinha imagens ou vídeo e eles não estão mais guardados, os
   * arquivos vão de novo (RN08); se estão guardados, vai sem arquivo (RN20).
   */
  async retry(id: string, files: File[] = [], onProgress?: UploadProgress) {
    const form = new FormData();
    appendFiles(form, files);

    const { data } = await api.post<{ post: Post }>(`/posts/${id}/retry`, form, {
      onUploadProgress: progressHandler(onProgress),
    });
    return data.post;
  },
};
