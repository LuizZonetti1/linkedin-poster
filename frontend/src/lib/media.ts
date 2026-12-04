import type { MediaType } from '../types/post';

/** RN04: JPG, PNG e GIF para imagem; MP4 para vídeo; até 50 MB. A API confere de novo. */
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;

export const ACCEPTED_TYPES: Record<MediaType, readonly string[]> = {
  IMAGE: ['image/jpeg', 'image/png', 'image/gif'],
  VIDEO: ['video/mp4'],
};

/** Valor do atributo `accept` do input de arquivo. */
export function acceptAttribute(mediaType: MediaType) {
  return ACCEPTED_TYPES[mediaType].join(',');
}

const WRONG_TYPE_MESSAGE: Record<MediaType, string> = {
  IMAGE: 'Formato não aceito. Escolha uma imagem JPG, PNG ou GIF.',
  VIDEO: 'Formato não aceito. Escolha um vídeo MP4.',
};

/** UC04 E2: devolve o motivo da recusa, ou null se o arquivo serve. */
export function validateMediaFile(file: File, mediaType: MediaType): string | null {
  if (!ACCEPTED_TYPES[mediaType].includes(file.type)) return WRONG_TYPE_MESSAGE[mediaType];
  if (file.size > MAX_FILE_SIZE_BYTES) return 'O arquivo passa de 50 MB. Escolha um arquivo menor.';
  if (file.size === 0) return 'O arquivo está vazio. Escolha outro.';
  return null;
}
