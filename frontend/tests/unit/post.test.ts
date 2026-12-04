import { describe, expect, it } from 'vitest';
import { composePostText, isHttpUrl, MAX_POST_LENGTH } from '../../src/lib/post';

describe('composePostText (UC04 A2)', () => {
  it('põe o link no fim, depois de uma linha em branco, como a API', () => {
    expect(composePostText('Olá', 'https://exemplo.com')).toBe('Olá\n\nhttps://exemplo.com');
  });

  it('ignora link vazio ou só com espaços', () => {
    expect(composePostText('Olá', '')).toBe('Olá');
    expect(composePostText('Olá', '   ')).toBe('Olá');
    expect(composePostText('Olá', null)).toBe('Olá');
  });

  it('conta o link no limite de 3.000 (RN02)', () => {
    const text = 'a'.repeat(MAX_POST_LENGTH - 10);
    expect(composePostText(text, 'https://exemplo.com').length).toBeGreaterThan(MAX_POST_LENGTH);
  });
});

describe('isHttpUrl', () => {
  it('aceita http e https', () => {
    expect(isHttpUrl('https://exemplo.com/artigo')).toBe(true);
    expect(isHttpUrl(' http://exemplo.com ')).toBe(true);
  });

  it('recusa outros protocolos e texto solto', () => {
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://exemplo.com')).toBe(false);
    expect(isHttpUrl('exemplo.com')).toBe(false);
  });
});
