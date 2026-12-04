/**
 * Escapa o texto para o "Little Text Format" do campo `commentary` da Posts API.
 * Caracteres reservados sem escape fazem o LinkedIn cortar ou interpretar o post.
 *
 * Reservados pela documentação: | { } @ [ ] ( ) < > # \ * _ ~
 * O `#` só é escapado quando não abre uma hashtag, para que `#typescript` continue
 * virando hashtag e `C#` apareça como texto.
 */
const ALWAYS_RESERVED = /[\\|{}@[\]()<>*_~]/g;
const HASH_NOT_STARTING_TAG = /#(?![\p{L}\p{N}])/gu;

export function escapeCommentary(text: string): string {
  return text.replace(ALWAYS_RESERVED, (char) => `\\${char}`).replace(HASH_NOT_STARTING_TAG, '\\#');
}
