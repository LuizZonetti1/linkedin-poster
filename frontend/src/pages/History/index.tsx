import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Alert } from '../../components/Alert';
import { ButtonRouterLink } from '../../components/Button';
import { HistoryItem, type HistoryItemAction } from '../../components/HistoryItem';
import { Loader } from '../../components/Loader';
import { useLinkedInStatus } from '../../hooks/useLinkedInStatus';
import { toApiError } from '../../lib/apiError';
import { HISTORY_REFRESH_MS, shouldRefreshHistory, splitHistory } from '../../lib/history';
import { validateRetryFiles } from '../../lib/media';
import { formatScheduleMoment } from '../../lib/schedule';
import { paths } from '../../routes/paths';
import { postsService } from '../../services/postsService';
import type { ApiError } from '../../types/api';
import type { Post } from '../../types/post';
import * as S from './styles';

const LINKEDIN_ERRORS = ['LINKEDIN_NOT_CONNECTED', 'LINKEDIN_TOKEN_EXPIRED'];
/**
 * O post mudou em outro lugar (outra aba, o publicador de agendados ou a limpeza
 * dos arquivos guardados): vale recarregar a lista.
 */
const STALE_ERRORS = [
  'POST_NOT_RETRYABLE',
  'POST_IN_PROGRESS',
  'POST_NOT_FOUND',
  'POST_NOT_SCHEDULED',
  'MEDIA_REQUIRED',
];

type Busy = { postId: string; action: HistoryItemAction };

/**
 * UC05: lista dos posts, com os agendados no topo. UC06: reenviar os que falharam.
 * UC09: alterar o horário ou cancelar um agendado.
 */
export function History() {
  const { linkedin, refresh: refreshLinkedIn } = useLinkedInStatus();
  const scheduledHeadingId = useId();
  const sentHeadingId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Cada carga ou mudança local ganha um número; uma carga antiga não desfaz uma mudança nova. */
  const version = useRef(0);

  const [posts, setPosts] = useState<Post[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy | null>(null);
  const [actionErrors, setActionErrors] = useState<Record<string, string>>({});
  const [announcement, setAnnouncement] = useState('');

  /** `quiet`: atualização automática; se falhar, mantém a lista que já está na tela. */
  const load = useCallback(async (quiet = false) => {
    const current = ++version.current;
    if (!quiet) setLoadError(null);
    try {
      const loaded = await postsService.list();
      if (current === version.current) setPosts(loaded);
    } catch (caught) {
      if (!quiet) setLoadError(toApiError(caught).message);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // RN16: o agendado sai sozinho; a lista acompanha enquanto algo pode mudar
  const refreshing = posts !== null && shouldRefreshHistory(posts) && busy === null;
  useEffect(() => {
    if (!refreshing) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void load(true);
    }, HISTORY_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [refreshing, load]);

  const { scheduled, sent } = useMemo(() => splitHistory(posts ?? []), [posts]);

  function setActionError(postId: string, message: string | null) {
    setActionErrors((current) => {
      const next = { ...current };
      if (message) next[postId] = message;
      else delete next[postId];
      return next;
    });
  }

  function startAction(post: Post, action: HistoryItemAction) {
    setBusy({ postId: post.id, action });
    setActionError(post.id, null);
    setAnnouncement('');
  }

  function replacePost(updated: Post) {
    version.current++;
    setPosts((current) =>
      current ? current.map((item) => (item.id === updated.id ? updated : item)) : current,
    );
  }

  /** Erros comuns às ações: conexão do LinkedIn e post que mudou em outro lugar. */
  function handleActionError(post: Post, apiError: ApiError) {
    setActionError(post.id, apiError.message);
    if (LINKEDIN_ERRORS.includes(apiError.code)) void refreshLinkedIn();
    if (STALE_ERRORS.includes(apiError.code)) void load();
  }

  async function handleRetry(post: Post, files: File[] = []) {
    // RN04 de novo para os arquivos escolhidos no reenvio, e os mesmos de antes (RN08)
    if (post.mediaType && files.length > 0) {
      const problem = validateRetryFiles(post.mediaType, post.mediaCount, files);
      if (problem) {
        setActionError(post.id, problem);
        return;
      }
    }

    startAction(post, 'retry');
    try {
      const updated = await postsService.retry(post.id, files);
      replacePost(updated);
      setAnnouncement(
        updated.status === 'PUBLISHED'
          ? 'Post publicado no LinkedIn.'
          : 'A publicação falhou de novo. O motivo está no post.',
      );
      if (updated.status === 'FAILED') void refreshLinkedIn();
    } catch (caught) {
      handleActionError(post, toApiError(caught));
    } finally {
      setBusy(null);
    }
  }

  async function handleReschedule(post: Post, scheduledAt: string) {
    startAction(post, 'reschedule');
    try {
      const updated = await postsService.reschedule(post.id, scheduledAt);
      replacePost(updated);
      if (updated.scheduledAt) {
        setAnnouncement(`Horário alterado para ${formatScheduleMoment(updated.scheduledAt)}.`);
      }
      return null;
    } catch (caught) {
      const apiError = toApiError(caught);
      // UC09 E2: horário inválido fica no campo; o resto vai para o post (E1)
      if (apiError.fields.scheduledAt) return apiError.fields.scheduledAt;
      handleActionError(post, apiError);
      return apiError.message;
    } finally {
      setBusy(null);
    }
  }

  async function handleCancel(post: Post) {
    startAction(post, 'cancel');
    try {
      await postsService.cancel(post.id);
      version.current++;
      setPosts((current) => (current ? current.filter((item) => item.id !== post.id) : current));
      setAnnouncement('Agendamento cancelado. O post e os arquivos foram apagados.');
      // O post some da lista; o foco vai para o título da página (RNF12)
      titleRef.current?.focus();
      return true;
    } catch (caught) {
      handleActionError(post, toApiError(caught));
      return false;
    } finally {
      setBusy(null);
    }
  }

  function renderItem(post: Post) {
    return (
      <HistoryItem
        key={post.id}
        post={post}
        onRetry={handleRetry}
        onReschedule={handleReschedule}
        onCancel={handleCancel}
        busyAction={busy?.postId === post.id ? busy.action : null}
        // RN07: uma ação por vez
        actionsDisabled={busy !== null && busy.postId !== post.id}
        actionError={actionErrors[post.id] ?? null}
        connectionExpiresAt={linkedin?.expiresAt ?? null}
      />
    );
  }

  return (
    <S.Container>
      <S.TitleRow>
        <S.Title ref={titleRef} tabIndex={-1}>
          Histórico
        </S.Title>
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

      {/* UC05 A3: agendados no topo, do mais próximo ao mais distante */}
      {scheduled.length > 0 && (
        <S.Section aria-labelledby={scheduledHeadingId}>
          <S.SectionTitle id={scheduledHeadingId}>Agendados</S.SectionTitle>
          <S.List>{scheduled.map(renderItem)}</S.List>
        </S.Section>
      )}

      {sent.length > 0 &&
        (scheduled.length > 0 ? (
          <S.Section aria-labelledby={sentHeadingId}>
            <S.SectionTitle id={sentHeadingId}>Enviados</S.SectionTitle>
            <S.List>{sent.map(renderItem)}</S.List>
          </S.Section>
        ) : (
          <S.List>{sent.map(renderItem)}</S.List>
        ))}
    </S.Container>
  );
}
