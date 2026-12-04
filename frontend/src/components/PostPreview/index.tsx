import { useId } from 'react';
import { VISIBILITY_LABEL } from '../../lib/format';
import { isHttpUrl } from '../../lib/post';
import type { MediaType, Visibility } from '../../types/post';
import * as S from './styles';

export type PreviewAttachment =
  | { kind: MediaType; url: string | null; name: string }
  | { kind: 'LINK'; url: string };

export type PostPreviewProps = {
  /** Texto final, já com o link no fim quando houver. */
  text: string;
  visibility: Visibility;
  attachment: PreviewAttachment | null;
  id?: string;
};

function hostnameOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** RF13: como o post vai aparecer no feed do LinkedIn (texto e anexo). */
export function PostPreview({ text, visibility, attachment, id }: PostPreviewProps) {
  const headingId = useId();
  const empty = text.trim().length === 0;

  return (
    <S.Container id={id} aria-labelledby={headingId}>
      <S.Heading id={headingId}>Como vai aparecer</S.Heading>

      <S.Card>
        <S.Author>
          <S.Avatar aria-hidden="true" />
          <S.AuthorText>
            <S.AuthorName>Você</S.AuthorName>
            <S.AuthorMeta>Agora · {VISIBILITY_LABEL[visibility]}</S.AuthorMeta>
          </S.AuthorText>
        </S.Author>

        <S.Text $empty={empty}>{empty ? 'O texto do post aparece aqui.' : text}</S.Text>

        {attachment?.kind === 'IMAGE' && (
          <S.Media>
            {attachment.url ? (
              <img src={attachment.url} alt={`Imagem anexada: ${attachment.name}`} />
            ) : (
              attachment.name
            )}
          </S.Media>
        )}

        {attachment?.kind === 'VIDEO' && (
          <S.Media>
            {attachment.url ? (
              <video src={attachment.url} controls muted playsInline preload="metadata">
                <track kind="captions" />
              </video>
            ) : (
              attachment.name
            )}
          </S.Media>
        )}

        {attachment?.kind === 'LINK' && isHttpUrl(attachment.url) && (
          <S.LinkCard>
            <span>Link</span>
            <strong>{hostnameOf(attachment.url)}</strong>
          </S.LinkCard>
        )}
      </S.Card>
    </S.Container>
  );
}
