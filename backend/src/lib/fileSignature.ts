/**
 * Formato real do arquivo pelos primeiros bytes. O `mimetype` vem do navegador e
 * pode estar errado (arquivo renomeado); conferir a assinatura evita mandar ao
 * LinkedIn algo que não é imagem nem vídeo.
 */
export type FileFormat = 'jpeg' | 'png' | 'gif' | 'mp4';

function startsWith(bytes: Uint8Array, signature: number[], offset = 0) {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

export function detectFileFormat(bytes: Uint8Array): FileFormat | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return 'gif';
  // MP4 (ISO base media): "ftyp" a partir do 5º byte
  if (startsWith(bytes, [0x66, 0x74, 0x79, 0x70], 4)) return 'mp4';
  return null;
}
