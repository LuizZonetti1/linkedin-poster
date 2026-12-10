/**
 * RN13: Publicando → Publicado ou Publicando → Falhou. Um post agendado começa
 * em Agendado e passa a Publicando no horário marcado (RF19).
 */
export type PostStatus = 'SCHEDULED' | 'PUBLISHING' | 'PUBLISHED' | 'FAILED';

export type MediaType = 'IMAGE' | 'VIDEO';

/** RN05: padrão Público. */
export type Visibility = 'PUBLIC' | 'CONNECTIONS';

export type Post = {
  id: string;
  text: string;
  mediaType: MediaType | null;
  /** Quantos arquivos o post tinha: 0 sem mídia, até 20 imagens ou 1 vídeo (RN03). */
  mediaCount: number;
  linkUrl: string | null;
  visibility: Visibility;
  status: PostStatus;
  linkedinPostUrn: string | null;
  postUrl: string | null;
  /** RN14: motivo da falha, em português. */
  error: string | null;
  createdAt: string;
  publishedAt: string | null;
  /** RF19: horário marcado; null quando o post foi publicado na hora. */
  scheduledAt: string | null;
  /** RN20: os arquivos ainda estão guardados, então o reenvio não os pede de novo. */
  mediaStored: boolean;
};

export type CreatePostInput = {
  text: string;
  visibility: Visibility;
  linkUrl?: string;
  /** Até 20 imagens ou um vídeo, na ordem em que aparecem no post. */
  files?: File[];
  /** RF19: com horário (ISO 8601 com fuso), o post é agendado em vez de publicado. */
  scheduledAt?: string;
};
