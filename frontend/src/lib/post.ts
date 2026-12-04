/** RN02: o limite do LinkedIn. A API confere de novo. */
export const MAX_POST_LENGTH = 3000;

/** Texto final do post, como a API monta: o link vai ao fim, após uma linha em branco (UC04 A2). */
export function composePostText(text: string, linkUrl?: string | null) {
  const link = linkUrl?.trim();
  return link ? `${text}\n\n${link}` : text;
}

/** Link aceito pela API: http ou https. */
export function isHttpUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export const INVALID_LINK_MESSAGE = 'Informe um link válido, começando com http:// ou https://.';
