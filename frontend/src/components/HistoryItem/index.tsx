import { ArrowUpRight, CalendarClock, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useRef, useState } from 'react';
import { attachmentLabel, formatDateTime, VISIBILITY_LABEL } from '../../lib/format';
import { historyMoment } from '../../lib/history';
import { acceptAttribute } from '../../lib/media';
import {
  formatScheduleMoment,
  scheduleProblem,
  toBrasiliaInputValue,
  toScheduleIso,
} from '../../lib/schedule';
import type { Post } from '../../types/post';
import { Button, ButtonLink } from '../Button';
import { StatusBadge } from '../StatusBadge';
import { TextField } from '../TextField';
import * as S from './styles';

/** A ação deste post que está em andamento. */
export type HistoryItemAction = 'retry' | 'reschedule' | 'cancel';

export type HistoryItemProps = {
  post: Post;
  /**
   * UC06. Se o post tinha imagens ou vídeo e eles não estão mais guardados, chega
   * com os arquivos escolhidos de novo (RN08); se estão, chega sem arquivo (RN20).
   */
  onRetry(post: Post, files?: File[]): void;
  /** UC09: novo horário (ISO 8601 com fuso). Resolve com o erro do campo, ou null se gravou. */
  onReschedule(post: Post, scheduledAt: string): Promise<string | null>;
  /** UC09 A1, já confirmado. Resolve true se o agendamento foi cancelado. */
  onCancel(post: Post): Promise<boolean>;
  /** A ação deste post em andamento, se houver. */
  busyAction?: HistoryItemAction | null;
  /** Bloqueia as ações enquanto outra está em andamento (RN07). */
  actionsDisabled?: boolean;
  /** Erro da última ação deste post. */
  actionError?: string | null;
  /** RN15: até quando vale a conexão com o LinkedIn; o novo horário tem de ser antes. */
  connectionExpiresAt?: string | null;
};

type Mode = 'view' | 'editing' | 'confirmingCancel';
type FocusTarget = 'input' | 'keepButton' | 'rescheduleButton' | 'cancelButton';

/** RN08: o que escolher de novo para reenviar. */
function chooseAgainMessage({ mediaType, mediaCount }: Post) {
  if (mediaType === 'VIDEO') return 'Para tentar de novo, escolha o vídeo outra vez.';
  if (mediaCount > 1) return `Para tentar de novo, escolha as ${mediaCount} imagens outra vez.`;
  return 'Para tentar de novo, escolha a imagem outra vez.';
}

export function HistoryItem({
  post,
  onRetry,
  onReschedule,
  onCancel,
  busyAction = null,
  actionsDisabled = false,
  actionError,
  connectionExpiresAt = null,
}: HistoryItemProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scheduleInputRef = useRef<HTMLInputElement>(null);
  const rescheduleButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const keepButtonRef = useRef<HTMLButtonElement>(null);
  const focusAfterRender = useRef<FocusTarget | null>(null);

  const [mode, setMode] = useState<Mode>('view');
  const [scheduleValue, setScheduleValue] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);

  const failed = post.status === 'FAILED';
  const scheduled = post.status === 'SCHEDULED';
  // Se o post saiu de Agendado (o publicador começou), o formulário some sozinho
  const editing = scheduled && mode === 'editing';
  const confirmingCancel = scheduled && mode === 'confirmingCancel';
  const mustChooseFiles = Boolean(post.mediaType) && !post.mediaStored;

  const moment = historyMoment(post);
  const meta = [
    // RF16: o agendado aparece com a data e a hora marcadas
    scheduled ? `Agendado para ${formatScheduleMoment(moment)}` : formatDateTime(moment),
    attachmentLabel(post),
    VISIBILITY_LABEL[post.visibility],
  ].join(' · ');

  // Leva o foco para onde a ação continua (RNF12)
  useEffect(() => {
    const target = focusAfterRender.current;
    if (!target) return;
    focusAfterRender.current = null;
    const element = {
      input: scheduleInputRef,
      keepButton: keepButtonRef,
      rescheduleButton: rescheduleButtonRef,
      cancelButton: cancelButtonRef,
    }[target].current;
    element?.focus();
  });

  function changeMode(next: Mode, focus: FocusTarget) {
    focusAfterRender.current = focus;
    setMode(next);
  }

  function handleRetryClick() {
    if (mustChooseFiles) {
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

  function startEditing() {
    setScheduleValue(post.scheduledAt ? toBrasiliaInputValue(new Date(post.scheduledAt)) : '');
    setFieldError(null);
    changeMode('editing', 'input');
  }

  async function handleRescheduleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // UC09 E2: confere antes de enviar (RN15); a API confere de novo
    const problem = scheduleProblem(scheduleValue, connectionExpiresAt);
    if (problem) {
      setFieldError(problem);
      scheduleInputRef.current?.focus();
      return;
    }

    const error = await onReschedule(post, toScheduleIso(scheduleValue));
    if (error) {
      setFieldError(error);
      scheduleInputRef.current?.focus();
      return;
    }
    changeMode('view', 'rescheduleButton');
  }

  async function handleConfirmCancel() {
    const cancelled = await onCancel(post);
    // Cancelado, o post sai da lista; senão, volta com o erro à vista
    if (!cancelled) changeMode('view', 'cancelButton');
  }

  return (
    <S.Container $failed={failed}>
      <S.Main>
        <S.Info>
          <S.Meta>{meta}</S.Meta>
          <S.Excerpt>{post.text}</S.Excerpt>
          {failed && post.error && <S.Reason>Motivo: {post.error}</S.Reason>}
          {failed && mustChooseFiles && !actionError && (
            <S.Notice>{chooseAgainMessage(post)}</S.Notice>
          )}
          {actionError && !editing && <S.Reason role="alert">{actionError}</S.Reason>}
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
              <Button
                onClick={handleRetryClick}
                loading={busyAction === 'retry'}
                disabled={actionsDisabled}
              >
                {busyAction === 'retry' ? 'Publicando…' : 'Tentar novamente'}
              </Button>
              {mustChooseFiles && post.mediaType && (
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

          {scheduled && mode === 'view' && (
            <>
              <Button
                ref={rescheduleButtonRef}
                variant="secondary"
                onClick={startEditing}
                disabled={actionsDisabled || busyAction !== null}
              >
                <CalendarClock aria-hidden="true" />
                Alterar horário
              </Button>
              <Button
                ref={cancelButtonRef}
                variant="secondary"
                onClick={() => changeMode('confirmingCancel', 'keepButton')}
                disabled={actionsDisabled || busyAction !== null}
              >
                <X aria-hidden="true" />
                Cancelar
              </Button>
            </>
          )}
        </S.Actions>
      </S.Main>

      {/* RF20 / UC09: novo horário, no horário de Brasília (RN15) */}
      {editing && (
        <S.ScheduleForm noValidate onSubmit={handleRescheduleSubmit}>
          <S.ScheduleField>
            <TextField
              ref={scheduleInputRef}
              type="datetime-local"
              label="Nova data e hora"
              hint="Horário de Brasília."
              min={toBrasiliaInputValue(new Date())}
              max={
                connectionExpiresAt
                  ? toBrasiliaInputValue(new Date(connectionExpiresAt))
                  : undefined
              }
              value={scheduleValue}
              error={fieldError ?? undefined}
              onChange={(event) => {
                setScheduleValue(event.target.value);
                setFieldError(null);
              }}
            />
          </S.ScheduleField>
          <S.PanelActions>
            <Button type="submit" loading={busyAction === 'reschedule'}>
              {busyAction === 'reschedule' ? 'Salvando…' : 'Salvar horário'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => changeMode('view', 'rescheduleButton')}
              disabled={busyAction === 'reschedule'}
            >
              Voltar
            </Button>
          </S.PanelActions>
        </S.ScheduleForm>
      )}

      {/* RF21 / UC09 A1: cancelar apaga o post e os arquivos (RN18) */}
      {confirmingCancel && (
        <S.ConfirmPanel role="group" aria-label="Confirmar cancelamento">
          <S.Question>
            Cancelar este agendamento? O post e os arquivos dele serão apagados.
          </S.Question>
          <S.PanelActions>
            <Button onClick={() => void handleConfirmCancel()} loading={busyAction === 'cancel'}>
              {busyAction === 'cancel' ? 'Cancelando…' : 'Sim, cancelar'}
            </Button>
            <Button
              ref={keepButtonRef}
              variant="secondary"
              onClick={() => changeMode('view', 'cancelButton')}
              disabled={busyAction === 'cancel'}
            >
              Não, manter
            </Button>
          </S.PanelActions>
        </S.ConfirmPanel>
      )}
    </S.Container>
  );
}
