import { describe, expect, it } from 'vitest';
import { historyMoment, shouldRefreshHistory, splitHistory } from '../../src/lib/history';
import type { Post } from '../../src/types/post';

function post(overrides: Partial<Post> & Pick<Post, 'id'>): Post {
  return {
    text: 'Texto do post',
    mediaType: null,
    mediaCount: 0,
    linkUrl: null,
    visibility: 'PUBLIC',
    status: 'PUBLISHED',
    linkedinPostUrn: null,
    postUrl: null,
    error: null,
    createdAt: '2026-12-01T12:00:00.000Z',
    publishedAt: null,
    scheduledAt: null,
    mediaStored: false,
    ...overrides,
  };
}

describe('historyMoment', () => {
  it('usa quando saiu no LinkedIn, se saiu', () => {
    const published = post({
      id: 'a',
      scheduledAt: '2026-12-20T12:00:00.000Z',
      publishedAt: '2026-12-20T12:01:00.000Z',
    });
    expect(historyMoment(published)).toBe('2026-12-20T12:01:00.000Z');
  });

  it('usa o horário marcado de um agendado, ou de um agendado que falhou', () => {
    const scheduled = post({
      id: 'a',
      status: 'SCHEDULED',
      scheduledAt: '2026-12-20T12:00:00.000Z',
    });
    const failed = post({ id: 'b', status: 'FAILED', scheduledAt: '2026-12-21T12:00:00.000Z' });
    expect(historyMoment(scheduled)).toBe('2026-12-20T12:00:00.000Z');
    expect(historyMoment(failed)).toBe('2026-12-21T12:00:00.000Z');
  });

  it('usa a criação de um post publicado na hora que falhou', () => {
    expect(historyMoment(post({ id: 'a', status: 'FAILED' }))).toBe('2026-12-01T12:00:00.000Z');
  });
});

describe('splitHistory', () => {
  it('põe os agendados à parte, do mais próximo ao mais distante', () => {
    const later = post({
      id: 'depois',
      status: 'SCHEDULED',
      scheduledAt: '2026-12-25T12:00:00.000Z',
    });
    const sooner = post({
      id: 'antes',
      status: 'SCHEDULED',
      scheduledAt: '2026-12-20T12:00:00.000Z',
    });
    const sent = post({ id: 'enviado', publishedAt: '2026-12-02T12:00:00.000Z' });

    const result = splitHistory([later, sent, sooner]);

    expect(result.scheduled.map((item) => item.id)).toEqual(['antes', 'depois']);
    expect(result.sent.map((item) => item.id)).toEqual(['enviado']);
  });

  it('ordena os enviados pelo momento mostrado, do mais recente ao mais antigo', () => {
    // Agendado no dia 1 e publicado no dia 20: fica acima do publicado no dia 5
    const scheduledThenPublished = post({
      id: 'agendado',
      createdAt: '2026-12-01T12:00:00.000Z',
      scheduledAt: '2026-12-20T12:00:00.000Z',
      publishedAt: '2026-12-20T12:01:00.000Z',
    });
    const publishedNow = post({
      id: 'na-hora',
      createdAt: '2026-12-05T12:00:00.000Z',
      publishedAt: '2026-12-05T12:00:05.000Z',
    });
    const failedNow = post({
      id: 'falhou',
      status: 'FAILED',
      createdAt: '2026-12-10T12:00:00.000Z',
    });

    const { sent } = splitHistory([publishedNow, failedNow, scheduledThenPublished]);

    expect(sent.map((item) => item.id)).toEqual(['agendado', 'falhou', 'na-hora']);
  });

  it('não mexe na lista recebida', () => {
    const posts = [
      post({ id: 'a', publishedAt: '2026-12-02T12:00:00.000Z' }),
      post({ id: 'b', publishedAt: '2026-12-03T12:00:00.000Z' }),
    ];
    splitHistory(posts);
    expect(posts.map((item) => item.id)).toEqual(['a', 'b']);
  });
});

describe('shouldRefreshHistory', () => {
  it('atualiza enquanto há post agendado ou publicando', () => {
    expect(shouldRefreshHistory([post({ id: 'a', status: 'SCHEDULED' })])).toBe(true);
    expect(shouldRefreshHistory([post({ id: 'a', status: 'PUBLISHING' })])).toBe(true);
  });

  it('não atualiza quando nada muda sozinho', () => {
    expect(shouldRefreshHistory([])).toBe(false);
    expect(shouldRefreshHistory([post({ id: 'a' }), post({ id: 'b', status: 'FAILED' })])).toBe(
      false,
    );
  });
});
