import type { MediaType, Visibility } from '../types/post';

// Datas no formato dd/mm/aaaa, no fuso de Brasília (requisitos, 7.1).
const TIME_ZONE = 'America/Sao_Paulo';

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

const shortDateFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('pt-BR', {
  timeZone: TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
});

const numberFormatter = new Intl.NumberFormat('pt-BR');

const sizeFormatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

/** 01/02/2027 */
export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}

/** 01/02 */
export function formatShortDate(iso: string) {
  return shortDateFormatter.format(new Date(iso));
}

/** 03/12/2026 · 18:40 */
export function formatDateTime(iso: string) {
  const date = new Date(iso);
  return `${dateFormatter.format(date)} · ${timeFormatter.format(date)}`;
}

/** 3.000 */
export function formatNumber(value: number) {
  return numberFormatter.format(value);
}

/** 1,2 MB */
export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${sizeFormatter.format(bytes / 1024)} KB`;
  return `${sizeFormatter.format(bytes / (1024 * 1024))} MB`;
}

/** Dias inteiros até a data, arredondando para cima (0 se já passou). */
export function daysUntil(iso: string, now = Date.now()) {
  const remaining = new Date(iso).getTime() - now;
  return Math.max(0, Math.ceil(remaining / (24 * 60 * 60 * 1000)));
}

const MEDIA_LABEL: Record<MediaType, string> = { IMAGE: 'Imagem', VIDEO: 'Vídeo' };

type AttachmentInfo = {
  mediaType: MediaType | null;
  mediaCount: number;
  linkUrl: string | null;
};

/** Tipo de anexo para o histórico (RF16): Imagem, 3 imagens, Vídeo, Link ou Sem anexo. */
export function attachmentLabel({ mediaType, mediaCount, linkUrl }: AttachmentInfo) {
  if (mediaType === 'IMAGE' && mediaCount > 1) return `${mediaCount} imagens`;
  if (mediaType) return MEDIA_LABEL[mediaType];
  if (linkUrl) return 'Link';
  return 'Sem anexo';
}

export const VISIBILITY_LABEL: Record<Visibility, string> = {
  PUBLIC: 'Público',
  CONNECTIONS: 'Só conexões',
};
