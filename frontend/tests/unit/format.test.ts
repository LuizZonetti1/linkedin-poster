import { describe, expect, it } from 'vitest';
import {
  attachmentLabel,
  daysUntil,
  formatDate,
  formatDateTime,
  formatFileSize,
  formatNumber,
  formatShortDate,
  VISIBILITY_LABEL,
} from '../../src/lib/format';

describe('datas no fuso de Brasília', () => {
  it('formata dd/mm/aaaa no horário de Brasília, não no UTC', () => {
    // 02:00 UTC de 01/02 ainda é 31/01 em Brasília (UTC-3)
    expect(formatDate('2027-02-01T02:00:00.000Z')).toBe('31/01/2027');
    expect(formatDate('2027-02-01T12:00:00.000Z')).toBe('01/02/2027');
  });

  it('formata data curta e data com hora', () => {
    expect(formatShortDate('2027-02-01T12:00:00.000Z')).toBe('01/02');
    expect(formatDateTime('2026-12-03T21:40:00.000Z')).toBe('03/12/2026 · 18:40');
  });
});

describe('daysUntil', () => {
  const now = Date.UTC(2026, 11, 4, 12);
  const day = 24 * 60 * 60 * 1000;

  it('arredonda para cima os dias que faltam', () => {
    expect(daysUntil(new Date(now + 5 * day).toISOString(), now)).toBe(5);
    expect(daysUntil(new Date(now + 4.2 * day).toISOString(), now)).toBe(5);
    expect(daysUntil(new Date(now + 60_000).toISOString(), now)).toBe(1);
  });

  it('não fica negativo depois do prazo', () => {
    expect(daysUntil(new Date(now - day).toISOString(), now)).toBe(0);
  });
});

describe('números e tamanhos em pt-BR', () => {
  it('usa ponto como separador de milhar (RF12)', () => {
    expect(formatNumber(3000)).toBe('3.000');
    expect(formatNumber(174)).toBe('174');
  });

  it('mostra o tamanho do arquivo com vírgula decimal', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(1.2 * 1024 * 1024)).toBe('1,2 MB');
  });
});

describe('rótulos do histórico (RF16)', () => {
  it('descreve o tipo de anexo', () => {
    const none = { mediaType: null, mediaCount: 0, linkUrl: null };
    expect(attachmentLabel({ ...none, mediaType: 'IMAGE', mediaCount: 1 })).toBe('Imagem');
    expect(attachmentLabel({ ...none, mediaType: 'IMAGE', mediaCount: 3 })).toBe('3 imagens');
    expect(attachmentLabel({ ...none, mediaType: 'VIDEO', mediaCount: 1 })).toBe('Vídeo');
    expect(attachmentLabel({ ...none, linkUrl: 'https://exemplo.com' })).toBe('Link');
    expect(attachmentLabel(none)).toBe('Sem anexo');
  });

  it('descreve a visibilidade (RN05)', () => {
    expect(VISIBILITY_LABEL.PUBLIC).toBe('Público');
    expect(VISIBILITY_LABEL.CONNECTIONS).toBe('Só conexões');
  });
});
