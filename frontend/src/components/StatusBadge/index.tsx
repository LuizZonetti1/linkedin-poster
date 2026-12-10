import type { PostStatus } from '../../types/post';
import * as S from './styles';

/** RN13: nomes dos status como aparecem na tela. */
export const STATUS_LABEL: Record<PostStatus, string> = {
  SCHEDULED: 'Agendado',
  PUBLISHING: 'Publicando',
  PUBLISHED: 'Publicado',
  FAILED: 'Falhou',
};

export function StatusBadge({ status }: { status: PostStatus }) {
  return <S.Container $status={status}>{STATUS_LABEL[status]}</S.Container>;
}
