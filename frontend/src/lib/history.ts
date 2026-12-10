import type { Post } from '../types/post';

/**
 * De quanto em quanto tempo o histórico se atualiza sozinho enquanto há post
 * agendado ou publicando: o publicador roda a cada 60 s (RN16).
 */
export const HISTORY_REFRESH_MS = 60_000;

/**
 * O momento que o histórico mostra de cada post: quando saiu no LinkedIn; se não
 * saiu, o horário marcado (agendado ou agendado que falhou); senão, quando foi criado.
 */
export function historyMoment(post: Post) {
  return post.publishedAt ?? post.scheduledAt ?? post.createdAt;
}

function timeOf(post: Post) {
  return new Date(historyMoment(post)).getTime();
}

/**
 * RF16 / UC05 A3: os agendados vão no topo, do mais próximo ao mais distante; os
 * outros, do mais recente ao mais antigo. Um post agendado há dias e publicado hoje
 * fica entre os de hoje, e não na data em que foi agendado.
 */
export function splitHistory(posts: Post[]) {
  const scheduled = posts
    .filter((post) => post.status === 'SCHEDULED')
    .sort((a, b) => timeOf(a) - timeOf(b));
  const sent = posts
    .filter((post) => post.status !== 'SCHEDULED')
    .sort((a, b) => timeOf(b) - timeOf(a));
  return { scheduled, sent };
}

/** Enquanto algum post pode mudar sem o usuário fazer nada, vale atualizar a lista. */
export function shouldRefreshHistory(posts: Post[]) {
  return posts.some((post) => post.status === 'SCHEDULED' || post.status === 'PUBLISHING');
}
