import { describe, expect, it } from 'vitest';
import { acceptAttribute, MAX_FILE_SIZE_BYTES, validateMediaFile } from '../../src/lib/media';

function fileOf(size: number, type: string, name = 'arquivo') {
  return new File([new Uint8Array(size)], name, { type });
}

describe('validateMediaFile (RN04, UC04 E2)', () => {
  it('aceita JPG, PNG e GIF como imagem e MP4 como vídeo', () => {
    expect(validateMediaFile(fileOf(10, 'image/jpeg'), 'IMAGE')).toBeNull();
    expect(validateMediaFile(fileOf(10, 'image/png'), 'IMAGE')).toBeNull();
    expect(validateMediaFile(fileOf(10, 'image/gif'), 'IMAGE')).toBeNull();
    expect(validateMediaFile(fileOf(10, 'video/mp4'), 'VIDEO')).toBeNull();
  });

  it('recusa formato fora da lista, dizendo o que aceita', () => {
    expect(validateMediaFile(fileOf(10, 'image/webp'), 'IMAGE')).toBe(
      'Formato não aceito. Escolha uma imagem JPG, PNG ou GIF.',
    );
    expect(validateMediaFile(fileOf(10, 'video/quicktime'), 'VIDEO')).toBe(
      'Formato não aceito. Escolha um vídeo MP4.',
    );
    expect(validateMediaFile(fileOf(10, 'video/mp4'), 'IMAGE')).not.toBeNull();
  });

  it('recusa arquivo acima de 50 MB ou vazio', () => {
    expect(validateMediaFile(fileOf(MAX_FILE_SIZE_BYTES, 'video/mp4'), 'VIDEO')).toBeNull();
    expect(validateMediaFile(fileOf(MAX_FILE_SIZE_BYTES + 1, 'video/mp4'), 'VIDEO')).toBe(
      'O arquivo passa de 50 MB. Escolha um arquivo menor.',
    );
    expect(validateMediaFile(fileOf(0, 'image/png'), 'IMAGE')).toBe(
      'O arquivo está vazio. Escolha outro.',
    );
  });

  it('monta o accept do input de arquivo', () => {
    expect(acceptAttribute('IMAGE')).toBe('image/jpeg,image/png,image/gif');
    expect(acceptAttribute('VIDEO')).toBe('video/mp4');
  });
});
