/** Arquivos mínimos com a assinatura (primeiros bytes) de cada formato aceito. */

function withSignature(signature: number[], size: number) {
  const buffer = Buffer.alloc(Math.max(size, signature.length));
  buffer.set(signature);
  return buffer;
}

export const jpegFile = (size = 2048) => withSignature([0xff, 0xd8, 0xff, 0xe0], size);
export const pngFile = (size = 2048) =>
  withSignature([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], size);
export const gifFile = (size = 2048) => withSignature([0x47, 0x49, 0x46, 0x38, 0x39, 0x61], size);
export const mp4File = (size = 4096) =>
  withSignature([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32], size);
