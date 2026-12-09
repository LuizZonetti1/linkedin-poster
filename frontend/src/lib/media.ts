import type { MediaType } from '../types/post';

/** RN04: JPG, PNG e GIF para imagem; MP4 para vídeo; até 50 MB cada. A API confere de novo. */
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
/** RN03: até 20 imagens num post (o limite do LinkedIn) ou um vídeo. */
export const MAX_IMAGES_PER_POST = 20;
/** RN04: os arquivos de um post somam até 100 MB. */
export const MAX_TOTAL_SIZE_BYTES = 100 * 1024 * 1024;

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

/**
 * RN03 e RN04: confere todos os arquivos do post (os já anexados mais os novos).
 * Devolve o motivo da recusa, ou null se servem. Com vários, diz qual arquivo falhou.
 */
export function validateMediaFiles(files: readonly File[], mediaType: MediaType): string | null {
  for (const file of files) {
    const problem = validateMediaFile(file, mediaType);
    if (problem) return files.length > 1 ? `${file.name}: ${problem}` : problem;
  }
  if (mediaType === 'VIDEO' && files.length > 1) return 'Um post tem um vídeo só. Escolha um.';
  if (files.length > MAX_IMAGES_PER_POST) {
    return `Um post tem no máximo ${MAX_IMAGES_PER_POST} imagens. Escolha menos.`;
  }
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > MAX_TOTAL_SIZE_BYTES) {
    return 'Os arquivos passam de 100 MB no total. Escolha menos imagens ou imagens menores.';
  }
  return null;
}

/** RN08: no reenvio vêm os mesmos arquivos, do mesmo tipo e na mesma quantidade. */
export function validateRetryFiles(
  mediaType: MediaType,
  mediaCount: number,
  files: readonly File[],
): string | null {
  const problem = validateMediaFiles(files, mediaType);
  if (problem) return problem;
  if (files.length !== mediaCount) {
    return mediaCount > 1
      ? `Este post tinha ${mediaCount} imagens. Escolha as ${mediaCount} de novo.`
      : 'Este post tinha um arquivo só. Escolha só ele de novo.';
  }
  return null;
}
