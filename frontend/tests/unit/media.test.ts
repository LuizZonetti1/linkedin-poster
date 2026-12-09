import { describe, expect, it } from 'vitest';
import {
  acceptAttribute,
  MAX_FILE_SIZE_BYTES,
  MAX_IMAGES_PER_POST,
  MAX_TOTAL_SIZE_BYTES,
  validateMediaFile,
  validateMediaFiles,
  validateRetryFiles,
} from '../../src/lib/media';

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

describe('validateMediaFiles (RN03, RN04)', () => {
  const images = (count: number, size = 10) =>
    Array.from({ length: count }, (_, index) => fileOf(size, 'image/jpeg', `foto-${index}.jpg`));

  it(`aceita de 1 a ${MAX_IMAGES_PER_POST} imagens`, () => {
    expect(validateMediaFiles(images(1), 'IMAGE')).toBeNull();
    expect(validateMediaFiles(images(MAX_IMAGES_PER_POST), 'IMAGE')).toBeNull();
  });

  it(`recusa mais de ${MAX_IMAGES_PER_POST} imagens`, () => {
    expect(validateMediaFiles(images(MAX_IMAGES_PER_POST + 1), 'IMAGE')).toBe(
      'Um post tem no máximo 20 imagens. Escolha menos.',
    );
  });

  it('recusa mais de um vídeo', () => {
    const videos = [fileOf(10, 'video/mp4', 'a.mp4'), fileOf(10, 'video/mp4', 'b.mp4')];
    expect(validateMediaFiles(videos, 'VIDEO')).toBe('Um post tem um vídeo só. Escolha um.');
  });

  it('diz qual arquivo falhou quando há vários', () => {
    const files = [...images(2), fileOf(10, 'image/webp', 'figura.webp')];
    expect(validateMediaFiles(files, 'IMAGE')).toBe(
      'figura.webp: Formato não aceito. Escolha uma imagem JPG, PNG ou GIF.',
    );
  });

  it('recusa quando os arquivos somam mais de 100 MB', () => {
    const size = Math.ceil(MAX_TOTAL_SIZE_BYTES / 3) + 1;
    expect(validateMediaFiles(images(3, size), 'IMAGE')).toBe(
      'Os arquivos passam de 100 MB no total. Escolha menos imagens ou imagens menores.',
    );
  });
});

describe('validateRetryFiles (RN08)', () => {
  it('exige a mesma quantidade de imagens do post original', () => {
    const two = [fileOf(10, 'image/png', 'a.png'), fileOf(10, 'image/png', 'b.png')];
    expect(validateRetryFiles('IMAGE', 2, two)).toBeNull();
    expect(validateRetryFiles('IMAGE', 3, two)).toBe(
      'Este post tinha 3 imagens. Escolha as 3 de novo.',
    );
  });

  it('confere o formato antes da quantidade', () => {
    expect(validateRetryFiles('IMAGE', 1, [fileOf(10, 'video/mp4')])).toBe(
      'Formato não aceito. Escolha uma imagem JPG, PNG ou GIF.',
    );
  });
});

describe('acceptAttribute', () => {
  it('serve para os dois tipos de mídia', () => {
    expect(acceptAttribute('IMAGE')).toBe('image/jpeg,image/png,image/gif');
    expect(acceptAttribute('VIDEO')).toBe('video/mp4');
  });
});
