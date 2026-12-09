import { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../components/Alert';
import { ButtonRouterLink } from '../../components/Button';
import { HistoryItem } from '../../components/HistoryItem';
import { Loader } from '../../components/Loader';
import { useLinkedInStatus } from '../../hooks/useLinkedInStatus';
import { toApiError } from '../../lib/apiError';
import { validateRetryFiles } from '../../lib/media';
import { paths } from '../../routes/paths';
import { postsService } from '../../services/postsService';
import type { Post } from '../../types/post';
import * as S from './styles';

const LINKEDIN_ERRORS = ['LINKEDIN_NOT_CONNECTED', 'LINKEDIN_TOKEN_EXPIRED'];
/** O post mudou em outro lugar (outra aba): vale recarregar a lista. */
const STALE_ERRORS = ['POST_NOT_RETRYABLE', 'POST_IN_PROGRESS', 'POST_NOT_FOUND'];

/** UC05: lista dos posts, do mais recente ao mais antigo. UC06: reenviar os que falharam. */
export function History() {
  const { refresh: refreshLinkedIn } = useLinkedInStatus();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [retryErrors, setRetryErrors] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState('');

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setPosts(await postsService.list());
    } catch (caught) {
      setLoadError(toApiError(caught).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function setRetryError(postId: string, message: string | null) {
    setRetryErrors((current) => {
      const next = { ...current };
      if (message) next[postId] = message;
      else delete next[postId];
      return next;
    });
  }

  async function handleRetry(post: Post, files: File[] = []) {
    // RN04 de novo para os arquivos escolhidos no reenvio, e os mesmos de antes (RN08)
    if (post.mediaType && files.length > 0) {
      const problem = validateRetryFiles(post.mediaType, post.mediaCount, files);
      if (problem) {
        setRetryError(post.id, problem);
        return;
      }
    }

    setRetryingId(post.id);
    setRetryError(post.id, null);
    setAnnouncement('');
    try {
      const updated = await postsService.retry(post.id, files);
      setPosts((current) =>
        current ? current.map((item) => (item.id === updated.id ? updated : item)) : current,
      );
      setAnnouncement(
        updated.status === 'PUBLISHED'
          ? 'Post publicado no LinkedIn.'
          : 'A publicação falhou de novo. O motivo está no post.',
      );
      if (updated.status === 'FAILED') void refreshLinkedIn();
    } catch (caught) {
      const apiError = toApiError(caught);
      setRetryError(post.id, apiError.message);
      if (LINKEDIN_ERRORS.includes(apiError.code)) void refreshLinkedIn();
      if (STALE_ERRORS.includes(apiError.code)) void load();
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <S.Container>
      <S.TitleRow>
        <S.Title>Histórico</S.Title>
        <S.Subtitle>Mais recentes primeiro</S.Subtitle>
      </S.TitleRow>

      <p className="sr-only" role="status">
        {announcement}
      </p>

      {posts === null && !loadError && <Loader label="Carregando o histórico…" />}

      {loadError && (
        <Alert
          action={
            <button type="button" onClick={() => void load()}>
              Tentar de novo
            </button>
          }
        >
          {loadError}
        </Alert>
      )}

      {posts?.length === 0 && (
        <S.Empty>
          <p>Você ainda não publicou nada.</p>
          <ButtonRouterLink to={paths.editor} variant="primary">
            Escrever um post
          </ButtonRouterLink>
        </S.Empty>
      )}

      {posts && posts.length > 0 && (
        <S.List>
          {posts.map((post) => (
            <HistoryItem
              key={post.id}
              post={post}
              onRetry={handleRetry}
              retrying={retryingId === post.id}
              // RN07: um reenvio por vez
              retryDisabled={retryingId !== null && retryingId !== post.id}
              retryError={retryErrors[post.id] ?? null}
            />
          ))}
        </S.List>
      )}
    </S.Container>
  );
}
