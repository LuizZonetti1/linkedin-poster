import { describe, expect, it } from 'vitest';
import { detectFileFormat } from '../../src/lib/fileSignature';
import { gifFile, jpegFile, mp4File, pngFile } from '../helpers/files';

describe('detectFileFormat', () => {
  it('reconhece JPG, PNG, GIF e MP4 pelos primeiros bytes', () => {
    expect(detectFileFormat(jpegFile())).toBe('jpeg');
    expect(detectFileFormat(pngFile())).toBe('png');
    expect(detectFileFormat(gifFile())).toBe('gif');
    expect(detectFileFormat(mp4File())).toBe('mp4');
  });

  it('não reconhece outros conteúdos nem arquivo vazio', () => {
    expect(detectFileFormat(Buffer.from('%PDF-1.7'))).toBeNull();
    expect(detectFileFormat(Buffer.alloc(0))).toBeNull();
  });
});
