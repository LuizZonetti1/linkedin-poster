import { ArrowUpRight } from 'lucide-react';
import { type ChangeEvent, useRef } from 'react';
import { attachmentLabel, formatDateTime, VISIBILITY_LABEL } from '../../lib/format';
import { acceptAttribute } from '../../lib/media';
import type { Post } from '../../types/post';
import { Button, ButtonLink } from '../Button';
import { StatusBadge } from '../StatusBadge';
import * as S from './styles';

export type HistoryItemProps = {
  post: Post;
  /** UC06. Se o post tinha imagens ou vídeo, chega com os arquivos escolhidos de novo (RN08). */
  onRetry(post: Post, files?: File[]): void;
  retrying?: boolean;
  /** Bloqueia o reenvio enquanto outra publicação está em andamento (RN07). */
  retryDisabled?: boolean;
  /** Erro do último reenvio deste post. */
  retryError?: string | null;
};

/** RN08: o que escolher de novo para reenviar. */
function chooseAgainMessage({ mediaType, mediaCount }: Post) {
  if (mediaType === 'VIDEO') return 'Para tentar de novo, escolha o vídeo outra vez.';
  if (mediaCount > 1) return `Para tentar de novo, escolha as ${mediaCount} imagens outra vez.`;
  return 'Para tentar de novo, escolha a imagem outra vez.';
}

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
    attachmentLabel(post),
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
    const files = Array.from(event.target.files ?? []);
    // Limpa para que escolher o mesmo arquivo de novo dispare o onChange
    event.target.value = '';
    if (files.length > 0) onRetry(post, files);
  }

  return (
    <S.Container $failed={failed}>
      <S.Info>
        <S.Meta>{meta}</S.Meta>
        <S.Excerpt>{post.text}</S.Excerpt>
        {failed && post.error && <S.Reason>Motivo: {post.error}</S.Reason>}
        {failed && post.mediaType && !retryError && <S.Notice>{chooseAgainMessage(post)}</S.Notice>}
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
                multiple={post.mediaCount > 1}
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
