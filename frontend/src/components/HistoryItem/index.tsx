import { ArrowUpRight } from 'lucide-react';
import { type ChangeEvent, useRef } from 'react';
import { attachmentLabel, formatDateTime, VISIBILITY_LABEL } from '../../lib/format';
import { acceptAttribute } from '../../lib/media';
import type { MediaType, Post } from '../../types/post';
import { Button, ButtonLink } from '../Button';
import { StatusBadge } from '../StatusBadge';
import * as S from './styles';

export type HistoryItemProps = {
  post: Post;
  /** UC06. Se o post tinha imagem ou vídeo, chega com o arquivo escolhido de novo (RN08). */
  onRetry(post: Post, file?: File): void;
  retrying?: boolean;
  /** Bloqueia o reenvio enquanto outra publicação está em andamento (RN07). */
  retryDisabled?: boolean;
  /** Erro do último reenvio deste post. */
  retryError?: string | null;
};

const CHOOSE_AGAIN: Record<MediaType, string> = {
  IMAGE: 'Para tentar de novo, escolha a imagem outra vez.',
  VIDEO: 'Para tentar de novo, escolha o vídeo outra vez.',
};

export function HistoryItem({
  post,
  onRetry,
  retrying = false,
  retryDisabled = false,
  retryError,
}: HistoryItemProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const failed = post.status === 'FAILED';
  const meta = [
    formatDateTime(post.createdAt),
    attachmentLabel(post.mediaType, post.linkUrl),
    VISIBILITY_LABEL[post.visibility],
  ].join(' · ');

  function handleRetryClick() {
    if (post.mediaType) {
      fileInputRef.current?.click();
      return;
    }
    onRetry(post);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Limpa para que escolher o mesmo arquivo de novo dispare o onChange
    event.target.value = '';
    if (file) onRetry(post, file);
  }

  return (
    <S.Container $failed={failed}>
      <S.Info>
        <S.Meta>{meta}</S.Meta>
        <S.Excerpt>{post.text}</S.Excerpt>
        {failed && post.error && <S.Reason>Motivo: {post.error}</S.Reason>}
        {failed && post.mediaType && !retryError && (
          <S.Notice>{CHOOSE_AGAIN[post.mediaType]}</S.Notice>
        )}
        {retryError && <S.Reason role="alert">{retryError}</S.Reason>}
      </S.Info>

      <S.Actions>
        <StatusBadge status={post.status} />

        {post.status === 'PUBLISHED' && post.postUrl && (
          <ButtonLink
            href={post.postUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Abrir no LinkedIn (abre em nova aba)"
          >
            Abrir no LinkedIn
            <ArrowUpRight aria-hidden="true" />
          </ButtonLink>
        )}

        {failed && (
          <>
            <Button onClick={handleRetryClick} loading={retrying} disabled={retryDisabled}>
              {retrying ? 'Publicando…' : 'Tentar novamente'}
            </Button>
            {post.mediaType && (
              <S.FileInput
                ref={fileInputRef}
                type="file"
                accept={acceptAttribute(post.mediaType)}
                onChange={handleFileChange}
              />
            )}
          </>
        )}
      </S.Actions>
    </S.Container>
  );
}
