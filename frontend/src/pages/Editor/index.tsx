import { CalendarClock, ChevronDown, Image, Link2, Plus, Send, Video, X } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from 'styled-components';
import { Alert } from '../../components/Alert';
import { Button } from '../../components/Button';
import { PostPreview, type PreviewAttachment } from '../../components/PostPreview';
import { TextField } from '../../components/TextField';
import { useLinkedInStatus } from '../../hooks/useLinkedInStatus';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useObjectUrls } from '../../hooks/useObjectUrls';
import { toApiError } from '../../lib/apiError';
import { formatFileSize, formatNumber, VISIBILITY_LABEL } from '../../lib/format';
import { canPublishWith, connectionSummary } from '../../lib/linkedinStatus';
import { acceptAttribute, MAX_IMAGES_PER_POST, validateMediaFiles } from '../../lib/media';
import { composePostText, INVALID_LINK_MESSAGE, isHttpUrl, MAX_POST_LENGTH } from '../../lib/post';
import {
  defaultScheduleValue,
  formatScheduleMoment,
  scheduleProblem,
  toBrasiliaInputValue,
  toScheduleIso,
} from '../../lib/schedule';
import { paths } from '../../routes/paths';
import { postsService } from '../../services/postsService';
import type { ApiError } from '../../types/api';
import type { MediaType, Post, Visibility } from '../../types/post';
import * as S from './styles';

/** RN03: até 20 imagens, um vídeo ou um link, sem misturar. */
type Attachment = { kind: MediaType; files: File[] } | { kind: 'LINK'; url: string };

type Outcome =
  | { kind: 'published'; post: Post }
  | { kind: 'scheduled'; post: Post }
  | { kind: 'failed'; post: Post }
  | { kind: 'error'; error: ApiError };

type FieldErrors = { text?: string; linkUrl?: string; file?: string; scheduledAt?: string };

/** UC04 publica na hora; UC08 agenda para uma data e hora. */
type When = 'now' | 'schedule';

const VISIBILITIES: Visibility[] = ['PUBLIC', 'CONNECTIONS'];

const LINKEDIN_ERRORS = ['LINKEDIN_NOT_CONNECTED', 'LINKEDIN_TOKEN_EXPIRED'];

/** Mesma referência quando não há arquivo, para o useObjectUrls não refazer as URLs. */
const NO_FILES: File[] = [];

/** "a imagem", "as 3 imagens" ou "o vídeo", para o andamento do envio. */
function mediaName(kind: MediaType, count: number) {
  if (kind === 'VIDEO') return 'o vídeo';
  return count > 1 ? `as ${count} imagens` : 'a imagem';
}

/** "3 de 20 imagens · 8,4 MB" */
function imagesSummary(files: File[]) {
  const total = files.reduce((sum, file) => sum + file.size, 0);
  return `${files.length} de ${MAX_IMAGES_PER_POST} imagens · ${formatFileSize(total)}`;
}

// Chave estável de cada arquivo na lista: o mesmo nome pode aparecer duas vezes.
const fileKeys = new WeakMap<File, number>();
let lastFileKey = 0;

function fileKey(file: File) {
  let key = fileKeys.get(file);
  if (key === undefined) {
    lastFileKey += 1;
    key = lastFileKey;
    fileKeys.set(file, key);
  }
  return key;
}

/** UC04: escrever, anexar, escolher a visibilidade, pré-visualizar e publicar ou agendar (UC08). */
export function Editor() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.queries.mobile);
  const { linkedin, refresh: refreshLinkedIn } = useLinkedInStatus();

  const titleId = useId();
  const counterId = useId();
  const textErrorId = useId();
  const linkErrorId = useId();
  const fileErrorId = useId();
  const imagesSummaryId = useId();
  const visibilityId = useId();
  const previewId = useId();
  const whenName = useId();

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const scheduleInputRef = useRef<HTMLInputElement>(null);
  const imageButtonRef = useRef<HTMLButtonElement>(null);
  const imageGridRef = useRef<HTMLUListElement>(null);
  const focusLinkInput = useRef(false);
  /** Posição da imagem removida, para o foco ir ao quadro que tomou o lugar dela. */
  const focusAfterRemove = useRef<number | null>(null);

  const [text, setText] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('PUBLIC');
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [publishing, setPublishing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [when, setWhen] = useState<When>('now');
  /** Valor do campo datetime-local, no horário de Brasília (RN15). */
  const [scheduleValue, setScheduleValue] = useState('');

  const scheduling = when === 'schedule';
  const files = attachment && attachment.kind !== 'LINK' ? attachment.files : NO_FILES;
  const fileKind = attachment && attachment.kind !== 'LINK' ? attachment.kind : null;
  const linkUrl = attachment?.kind === 'LINK' ? attachment.url.trim() : '';
  const fileUrls = useObjectUrls(files);

  // RF12/RN02: conta o texto final, com o link que vai ao fim
  const finalText = composePostText(text, linkUrl);
  const length = finalText.length;
  const tooLong = length > MAX_POST_LENGTH;
  const empty = text.trim().length === 0;
  const linkedinReady = canPublishWith(linkedin);
  // UC04 E1 e E3: sem texto, acima do limite ou sem conexão, Publicar fica desabilitado
  const canSubmit = !empty && !tooLong && linkedinReady && !publishing;

  useEffect(() => {
    if (focusLinkInput.current && attachment?.kind === 'LINK') {
      focusLinkInput.current = false;
      linkInputRef.current?.focus();
    }

    // Sem isso o foco se perderia com o botão de remover que sumiu
    const removed = focusAfterRemove.current;
    if (removed !== null) {
      focusAfterRemove.current = null;
      const buttons = imageGridRef.current?.querySelectorAll('button');
      const next = buttons?.[Math.min(removed, buttons.length - 1)];
      (next ?? imageButtonRef.current)?.focus();
    }
  }, [attachment]);

  /** Qualquer mudança no post tira o resultado anterior da tela. */
  function edited() {
    if (outcome) setOutcome(null);
  }

  function handleFileChange(kind: MediaType, event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    // Limpa para que escolher o mesmo arquivo de novo dispare o onChange
    event.target.value = '';
    if (selected.length === 0) return;

    // Imagens novas se somam às do post; um vídeo, ou imagens no lugar de vídeo ou link, substituem o anexo
    const kept = attachment?.kind === 'IMAGE' && kind === 'IMAGE' ? attachment.files : [];
    const next = [...kept, ...selected];

    // UC04 E2: recusa o anexo e diz o motivo
    const problem = validateMediaFiles(next, kind);
    if (problem) {
      setErrors((current) => ({ ...current, file: problem }));
      return;
    }
    setAttachment({ kind, files: next });
    setErrors((current) => ({ ...current, file: undefined, linkUrl: undefined }));
    edited();
  }

  function openLink() {
    if (attachment?.kind !== 'LINK') setAttachment({ kind: 'LINK', url: '' });
    focusLinkInput.current = true;
    setErrors((current) => ({ ...current, file: undefined }));
    edited();
  }

  function removeAttachment() {
    setAttachment(null);
    setErrors((current) => ({ ...current, file: undefined, linkUrl: undefined }));
    edited();
  }

  function removeImage(index: number) {
    const remaining = files.filter((_, position) => position !== index);
    focusAfterRemove.current = index;
    setAttachment(remaining.length > 0 ? { kind: 'IMAGE', files: remaining } : null);
    setErrors((current) => ({ ...current, file: undefined }));
    edited();
  }

  function chooseWhen(next: When) {
    setWhen(next);
    // RN15: sugere um horário para o usuário só ajustar
    if (next === 'schedule' && !scheduleValue) setScheduleValue(defaultScheduleValue());
    setErrors((current) => ({ ...current, scheduledAt: undefined }));
    edited();
  }

  function clearPost() {
    setText('');
    setAttachment(null);
    setPreviewOpen(false);
    setWhen('now');
    setScheduleValue('');
  }

  function handleResult(post: Post) {
    if (post.status === 'PUBLISHED') {
      setOutcome({ kind: 'published', post });
      clearPost();
      return;
    }
    // UC08 passo 5: agendado; sai sozinho no horário
    if (post.status === 'SCHEDULED') {
      setOutcome({ kind: 'scheduled', post });
      clearPost();
      return;
    }
    // UC04 E4: ficou salvo como Falhou, com o motivo (RN14)
    setOutcome({ kind: 'failed', post });
    void refreshLinkedIn();
  }

  function handleError(caught: unknown) {
    const apiError = toApiError(caught);
    setErrors({
      text: apiError.fields.text,
      linkUrl: apiError.fields.linkUrl,
      file: apiError.fields.file,
      scheduledAt: apiError.fields.scheduledAt,
    });
    setOutcome({ kind: 'error', error: apiError });
    if (LINKEDIN_ERRORS.includes(apiError.code)) void refreshLinkedIn();
  }

  async function run(action: () => Promise<Post>) {
    setPublishing(true);
    setOutcome(null);
    setProgress(files.length > 0 ? 0 : null);
    try {
      handleResult(await action());
    } catch (caught) {
      handleError(caught);
    } finally {
      setPublishing(false);
      setProgress(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) return;
    if (linkUrl && !isHttpUrl(linkUrl)) {
      setErrors((current) => ({ ...current, linkUrl: INVALID_LINK_MESSAGE }));
      linkInputRef.current?.focus();
      return;
    }

    // UC08 E1: confere o horário antes de enviar os arquivos (RN15)
    let scheduledAt: string | undefined;
    if (scheduling) {
      const problem = scheduleProblem(scheduleValue, linkedin?.expiresAt ?? null);
      if (problem) {
        setErrors((current) => ({ ...current, scheduledAt: problem }));
        scheduleInputRef.current?.focus();
        return;
      }
      scheduledAt = toScheduleIso(scheduleValue);
    }

    setErrors({});
    await run(() =>
      postsService.create(
        { text, visibility, linkUrl: linkUrl || undefined, files, scheduledAt },
        files.length > 0 ? setProgress : undefined,
      ),
    );
  }

  /** UC06 a partir do Editor: reenvia o mesmo post, com os arquivos ainda anexados (RN08). */
  async function retry(post: Post) {
    await run(() => postsService.retry(post.id, files, files.length > 0 ? setProgress : undefined));
  }

  const previewAttachment: PreviewAttachment | null =
    attachment?.kind === 'LINK'
      ? { kind: 'LINK', url: linkUrl }
      : attachment?.kind === 'VIDEO'
        ? {
            kind: 'VIDEO',
            url: fileUrls.get(attachment.files[0]) ?? null,
            name: attachment.files[0].name,
          }
        : attachment
          ? {
              kind: 'IMAGE',
              images: attachment.files.map((file) => ({
                url: fileUrls.get(file) ?? null,
                name: file.name,
              })),
            }
          : null;

  const preview = (
    <PostPreview
      id={previewId}
      text={finalText}
      visibility={visibility}
      attachment={previewAttachment}
    />
  );

  const visibilitySelect = (
    <S.VisibilityField $grow={isMobile}>
      <S.HiddenLabel htmlFor={visibilityId}>Visibilidade</S.HiddenLabel>
      <S.Select
        id={visibilityId}
        $tall={isMobile}
        value={visibility}
        onChange={(event) => {
          setVisibility(event.target.value as Visibility);
          edited();
        }}
      >
        {VISIBILITIES.map((option) => (
          <option key={option} value={option}>
            {VISIBILITY_LABEL[option]}
          </option>
        ))}
      </S.Select>
      <ChevronDown aria-hidden="true" />
    </S.VisibilityField>
  );

  const submitLabel = publishing
    ? scheduling
      ? 'Agendando…'
      : 'Publicando…'
    : scheduling
      ? 'Agendar'
      : 'Publicar';

  const publishButton = (
    <Button type="submit" size={isMobile ? 'lg' : 'md'} loading={publishing} disabled={!canSubmit}>
      {submitLabel}
    </Button>
  );

  const connectionExpiresAt = linkedin?.expiresAt ?? null;

  // RF19: publicar agora ou agendar (UC08), com o horário de Brasília (RN15)
  const whenControl = (
    <S.WhenGroup>
      <S.WhenLegend>Quando publicar</S.WhenLegend>
      <S.WhenOptions>
        <S.WhenOption $checked={!scheduling}>
          <input
            type="radio"
            name={whenName}
            value="now"
            checked={!scheduling}
            onChange={() => chooseWhen('now')}
          />
          <Send aria-hidden="true" />
          Agora
        </S.WhenOption>
        <S.WhenOption $checked={scheduling}>
          <input
            type="radio"
            name={whenName}
            value="schedule"
            checked={scheduling}
            onChange={() => chooseWhen('schedule')}
          />
          <CalendarClock aria-hidden="true" />
          Agendar
        </S.WhenOption>
      </S.WhenOptions>

      {scheduling && (
        <S.WhenField>
          <TextField
            ref={scheduleInputRef}
            type="datetime-local"
            label="Data e hora"
            hint={
              connectionExpiresAt
                ? `Horário de Brasília. Até ${formatScheduleMoment(connectionExpiresAt)}, quando vence a conexão com o LinkedIn.`
                : 'Horário de Brasília.'
            }
            min={toBrasiliaInputValue(new Date())}
            max={
              connectionExpiresAt ? toBrasiliaInputValue(new Date(connectionExpiresAt)) : undefined
            }
            value={scheduleValue}
            error={errors.scheduledAt}
            onChange={(event) => {
              setScheduleValue(event.target.value);
              setErrors((current) => ({ ...current, scheduledAt: undefined }));
              edited();
            }}
          />
        </S.WhenField>
      )}
    </S.WhenGroup>
  );

  const describedBy = [counterId, (errors.text || tooLong) && textErrorId]
    .filter(Boolean)
    .join(' ');

  return (
    <S.Container>
      <S.Columns>
        <S.EditorColumn>
          <S.TitleRow>
            <S.Title id={titleId}>O que você quer contar hoje?</S.Title>
            {!isMobile && linkedin && (
              <S.ConnectionInfo>{connectionSummary(linkedin)}</S.ConnectionInfo>
            )}
          </S.TitleRow>

          {linkedin?.status === 'NOT_CONNECTED' && (
            <Alert variant="warning" action={<Link to={paths.account}>Conectar LinkedIn</Link>}>
              Sua conta do LinkedIn não está conectada. Conecte para publicar.
            </Alert>
          )}

          <S.Form onSubmit={handleSubmit} noValidate aria-labelledby={titleId}>
            <S.Fieldset disabled={publishing}>
              <S.PostBox $invalid={tooLong || Boolean(errors.text)}>
                <S.TextArea
                  aria-labelledby={titleId}
                  aria-describedby={describedBy}
                  aria-invalid={tooLong || Boolean(errors.text) || undefined}
                  placeholder="Escreva seu post…"
                  value={text}
                  onChange={(event) => {
                    setText(event.target.value);
                    setErrors((current) => ({ ...current, text: undefined }));
                    edited();
                  }}
                />

                {attachment && (
                  <S.AttachmentArea>
                    {attachment.kind === 'LINK' && (
                      <S.Attached>
                        <S.Thumb aria-hidden="true">
                          <Link2 />
                        </S.Thumb>
                        <S.LinkInput
                          ref={linkInputRef}
                          type="url"
                          inputMode="url"
                          aria-label="Link do post"
                          placeholder="https://"
                          value={attachment.url}
                          aria-invalid={errors.linkUrl ? true : undefined}
                          aria-describedby={errors.linkUrl ? linkErrorId : undefined}
                          onChange={(event) => {
                            setAttachment({ kind: 'LINK', url: event.target.value });
                            setErrors((current) => ({ ...current, linkUrl: undefined }));
                            edited();
                          }}
                        />
                        <S.IconButton
                          type="button"
                          aria-label="Remover link"
                          onClick={removeAttachment}
                        >
                          <X aria-hidden="true" />
                        </S.IconButton>
                      </S.Attached>
                    )}

                    {attachment.kind === 'VIDEO' && (
                      <S.Attached>
                        <S.Thumb aria-hidden="true">
                          <Video />
                        </S.Thumb>
                        <S.FileName title={attachment.files[0].name}>
                          {attachment.files[0].name} · {formatFileSize(attachment.files[0].size)}
                        </S.FileName>
                        <S.IconButton
                          type="button"
                          aria-label={`Remover ${attachment.files[0].name}`}
                          onClick={removeAttachment}
                        >
                          <X aria-hidden="true" />
                        </S.IconButton>
                      </S.Attached>
                    )}

                    {attachment.kind === 'IMAGE' && (
                      <>
                        <S.ImageGrid
                          ref={imageGridRef}
                          aria-label="Imagens anexadas"
                          aria-describedby={imagesSummaryId}
                        >
                          {attachment.files.map((file, index) => {
                            const url = fileUrls.get(file);
                            return (
                              <S.ImageTile key={fileKey(file)} title={file.name}>
                                {url ? <img src={url} alt="" /> : <Image aria-hidden="true" />}
                                <S.TileRemove
                                  type="button"
                                  aria-label={`Remover ${file.name}`}
                                  onClick={() => removeImage(index)}
                                >
                                  <X aria-hidden="true" />
                                </S.TileRemove>
                              </S.ImageTile>
                            );
                          })}
                          {attachment.files.length < MAX_IMAGES_PER_POST && (
                            <li>
                              <S.AddTile
                                type="button"
                                aria-label="Adicionar mais imagens"
                                aria-describedby={errors.file ? fileErrorId : undefined}
                                onClick={() => imageInputRef.current?.click()}
                              >
                                <Plus aria-hidden="true" />
                              </S.AddTile>
                            </li>
                          )}
                        </S.ImageGrid>
                        <S.AttachmentSummary id={imagesSummaryId}>
                          {imagesSummary(attachment.files)}
                        </S.AttachmentSummary>
                      </>
                    )}

                    {errors.linkUrl && (
                      <S.FieldError id={linkErrorId}>{errors.linkUrl}</S.FieldError>
                    )}
                  </S.AttachmentArea>
                )}

                <S.ActionBar>
                  <S.AttachButton
                    ref={imageButtonRef}
                    type="button"
                    aria-label={`Anexar imagens (até ${MAX_IMAGES_PER_POST}; JPG, PNG ou GIF; até 50 MB cada)`}
                    aria-pressed={attachment?.kind === 'IMAGE'}
                    aria-describedby={errors.file ? fileErrorId : undefined}
                    onClick={() => imageInputRef.current?.click()}
                  >
                    <Image aria-hidden="true" />
                  </S.AttachButton>
                  <S.AttachButton
                    type="button"
                    aria-label="Anexar vídeo (MP4, até 50 MB)"
                    aria-pressed={attachment?.kind === 'VIDEO'}
                    aria-describedby={errors.file ? fileErrorId : undefined}
                    onClick={() => videoInputRef.current?.click()}
                  >
                    <Video aria-hidden="true" />
                  </S.AttachButton>
                  <S.AttachButton
                    type="button"
                    aria-label="Anexar link"
                    aria-pressed={attachment?.kind === 'LINK'}
                    onClick={openLink}
                  >
                    <Link2 aria-hidden="true" />
                  </S.AttachButton>

                  {!isMobile && visibilitySelect}
                  <S.Spacer />
                  <S.Counter id={counterId} $over={tooLong}>
                    <span aria-hidden="true">
                      {formatNumber(length)} / {formatNumber(MAX_POST_LENGTH)}
                    </span>
                    <span className="sr-only">
                      {formatNumber(length)} de {formatNumber(MAX_POST_LENGTH)} caracteres
                    </span>
                  </S.Counter>
                  {!isMobile && publishButton}
                </S.ActionBar>
              </S.PostBox>

              {(errors.text || tooLong) && (
                <S.FieldError id={textErrorId}>
                  {errors.text ??
                    `O texto passa de ${formatNumber(MAX_POST_LENGTH)} caracteres. Corte ${formatNumber(length - MAX_POST_LENGTH)} para publicar.`}
                </S.FieldError>
              )}
              {errors.file && (
                <S.FieldError id={fileErrorId} role="alert">
                  {errors.file}
                </S.FieldError>
              )}

              {whenControl}

              <S.HiddenInput
                ref={imageInputRef}
                type="file"
                multiple
                accept={acceptAttribute('IMAGE')}
                onChange={(event) => handleFileChange('IMAGE', event)}
              />
              <S.HiddenInput
                ref={videoInputRef}
                type="file"
                accept={acceptAttribute('VIDEO')}
                onChange={(event) => handleFileChange('VIDEO', event)}
              />

              {isMobile && (
                <>
                  <S.MobileOptions>
                    {visibilitySelect}
                    <Button
                      variant="secondary"
                      aria-expanded={previewOpen}
                      aria-controls={previewId}
                      onClick={() => setPreviewOpen((open) => !open)}
                    >
                      {previewOpen ? 'Ocultar prévia' : 'Ver prévia'}
                    </Button>
                  </S.MobileOptions>
                  {previewOpen && preview}
                  <div>{publishButton}</div>
                </>
              )}
            </S.Fieldset>

            {/* RNF09: mostra que a publicação está em andamento */}
            <div role="status">
              {publishing && (
                <S.Progress>
                  {progress !== null && progress < 1 && fileKind
                    ? `Enviando ${mediaName(fileKind, files.length)}… ${Math.round(progress * 100)}%`
                    : scheduling
                      ? 'Agendando…'
                      : fileKind === 'VIDEO'
                        ? 'Publicando no LinkedIn… Vídeos podem levar alguns minutos.'
                        : 'Publicando no LinkedIn…'}
                </S.Progress>
              )}
            </div>

            {outcome && (
              <OutcomeAlert
                outcome={outcome}
                fileKind={fileKind}
                fileCount={files.length}
                onRetry={retry}
              />
            )}
          </S.Form>
        </S.EditorColumn>

        {!isMobile && <S.PreviewColumn>{preview}</S.PreviewColumn>}
      </S.Columns>
    </S.Container>
  );
}

type OutcomeAlertProps = {
  outcome: Outcome;
  /** Tipo e quantidade dos arquivos ainda anexados no Editor, para saber se dá para reenviar daqui. */
  fileKind: MediaType | null;
  fileCount: number;
  onRetry(post: Post): void;
};

/** RF15: o link do post publicado, ou o motivo da falha. */
function OutcomeAlert({ outcome, fileKind, fileCount, onRetry }: OutcomeAlertProps) {
  if (outcome.kind === 'published') {
    const { postUrl } = outcome.post;
    return (
      <Alert
        variant="success"
        action={
          postUrl && (
            <a href={postUrl} target="_blank" rel="noopener noreferrer">
              Abrir no LinkedIn<span className="sr-only"> (abre em nova aba)</span>
            </a>
          )
        }
      >
        Post publicado no LinkedIn.
      </Alert>
    );
  }

  if (outcome.kind === 'scheduled') {
    const { scheduledAt } = outcome.post;
    return (
      <Alert variant="success" action={<Link to={paths.history}>Ver no histórico</Link>}>
        Post agendado{scheduledAt ? ` para ${formatScheduleMoment(scheduledAt)}` : ''}. Ele vai ser
        publicado sozinho no horário marcado.
      </Alert>
    );
  }

  if (outcome.kind === 'failed') {
    const { post } = outcome;
    // RN08: post com mídia só é reenviado daqui se os mesmos arquivos ainda estiverem anexados
    const canRetryHere =
      !post.mediaType || (post.mediaType === fileKind && post.mediaCount === fileCount);
    return (
      <Alert
        action={
          <>
            {canRetryHere && (
              <button type="button" onClick={() => onRetry(post)}>
                Tentar novamente
              </button>
            )}
            <Link to={paths.history}>Ver no histórico</Link>
          </>
        }
      >
        Não foi possível publicar. Motivo: {post.error ?? 'erro desconhecido.'} O post ficou salvo
        no histórico.
      </Alert>
    );
  }

  const { error } = outcome;
  const action = LINKEDIN_ERRORS.includes(error.code) ? (
    <Link to={paths.account}>Ir para a Conta</Link>
  ) : error.code === 'POST_IN_PROGRESS' ? (
    <Link to={paths.history}>Ver no histórico</Link>
  ) : undefined;

  return <Alert action={action}>{error.message}</Alert>;
}
