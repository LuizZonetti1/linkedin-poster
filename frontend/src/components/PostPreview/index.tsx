import { useId } from 'react';
import { VISIBILITY_LABEL } from '../../lib/format';
import { isHttpUrl } from '../../lib/post';
import type { Visibility } from '../../types/post';
import * as S from './styles';

/** Arquivo anexado; `url` é null enquanto a URL local ainda não existe. */
export type PreviewFile = { url: string | null; name: string };

export type PreviewAttachment =
  | { kind: 'IMAGE'; images: PreviewFile[] }
  | ({ kind: 'VIDEO' } & PreviewFile)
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

/**
 * Como o feed arruma várias imagens: quantas das 6 colunas cada uma ocupa. Com
 * mais de 5, aparecem as 5 primeiras e a última mostra quantas faltam.
 */
function mosaicSpans(count: number): S.MosaicSpan[] {
  if (count === 2) return [3, 3];
  if (count === 3) return [6, 3, 3];
  if (count === 4) return [6, 2, 2, 2];
  return [3, 3, 2, 2, 2];
}

function PreviewImage({ image }: { image: PreviewFile }) {
  if (!image.url) return image.name;
  return <img src={image.url} alt={`Imagem anexada: ${image.name}`} />;
}

function ImageMosaic({ images }: { images: PreviewFile[] }) {
  const spans = mosaicSpans(images.length);
  const hidden = images.length - spans.length;

  return (
    <S.Mosaic>
      {spans.map((span, slot) => {
        const showsRest = hidden > 0 && slot === spans.length - 1;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: cada posição do mosaico é um quadro fixo
          <S.MosaicItem key={slot} $span={span}>
            <PreviewImage image={images[slot]} />
            {showsRest && (
              <S.MoreImages>
                <span aria-hidden="true">+{hidden}</span>
                <span className="sr-only">e mais {hidden} imagens</span>
              </S.MoreImages>
            )}
          </S.MosaicItem>
        );
      })}
    </S.Mosaic>
  );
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

        {attachment?.kind === 'IMAGE' &&
          attachment.images.length > 0 &&
          (attachment.images.length > 1 ? (
            <ImageMosaic images={attachment.images} />
          ) : (
            <S.Media>
              <PreviewImage image={attachment.images[0]} />
            </S.Media>
          ))}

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
