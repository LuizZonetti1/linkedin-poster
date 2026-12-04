import { describe, expect, it } from 'vitest';
import { escapeCommentary } from '../../src/lib/escapeCommentary';

describe('escapeCommentary (Little Text Format)', () => {
  it('não altera texto sem caracteres reservados', () => {
    expect(escapeCommentary('Publiquei um projeto novo hoje. Valeu, pessoal!')).toBe(
      'Publiquei um projeto novo hoje. Valeu, pessoal!',
    );
  });

  it('escapa parênteses, colchetes, chaves e sinais de maior/menor', () => {
    expect(escapeCommentary('LinkPost (v1) [beta] {ok} <3 > 2')).toBe(
      'LinkPost \\(v1\\) \\[beta\\] \\{ok\\} \\<3 \\> 2',
    );
  });

  it('escapa @, |, ~, _ e *', () => {
    expect(escapeCommentary('@time | ~ snake_case *negrito*')).toBe(
      '\\@time \\| \\~ snake\\_case \\*negrito\\*',
    );
  });

  it('escapa a própria barra invertida antes de tudo', () => {
    expect(escapeCommentary('C:\\pasta (1)')).toBe('C:\\\\pasta \\(1\\)');
  });

  it('mantém hashtags funcionando', () => {
    expect(escapeCommentary('Estudando #typescript e #React19 #programação')).toBe(
      'Estudando #typescript e #React19 #programação',
    );
  });

  it('escapa # que não abre hashtag', () => {
    expect(escapeCommentary('Vagas de C# e F# # fim')).toBe('Vagas de C\\# e F\\# \\# fim');
  });

  it('escapa um post real com link e emojis', () => {
    const text =
      'Terminei o LinkPost 🚀 (projeto pessoal) usando Node + React.\n\n' +
      'Código: https://github.com/fulano/linkpost_v1 #opensource';

    expect(escapeCommentary(text)).toBe(
      'Terminei o LinkPost 🚀 \\(projeto pessoal\\) usando Node + React.\n\n' +
        'Código: https://github.com/fulano/linkpost\\_v1 #opensource',
    );
  });
});
