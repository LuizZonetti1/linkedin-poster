import { describe, expect, it, vi } from 'vitest';
import { createScheduledPublisher } from '../../src/services/scheduledPublisher';

const NOTHING = { published: 0, failed: 0, postponed: 0, skipped: 0 };

function fakeService() {
  return {
    publishDue: vi.fn(async (_now?: Date) => NOTHING),
    cleanupStoredMedia: vi.fn(async (_now?: Date) => 0),
  };
}

describe('publicador de agendados (ADR 10)', () => {
  it('publica os vencidos e depois limpa o bucket, com o mesmo horário', async () => {
    const service = fakeService();
    const now = new Date('2026-12-10T23:00:00Z');

    await createScheduledPublisher(service).runOnce(now);

    expect(service.publishDue).toHaveBeenCalledWith(now);
    expect(service.cleanupStoredMedia).toHaveBeenCalledWith(now);
  });

  it('pula a vez enquanto a rodada anterior não terminou', async () => {
    const service = fakeService();
    let finish = () => {};
    service.publishDue.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve(NOTHING);
        }),
    );
    const publisher = createScheduledPublisher(service);

    const first = publisher.runOnce();
    expect(await publisher.runOnce()).toBe(false);
    finish();
    expect(await first).toBe(true);

    expect(await publisher.runOnce()).toBe(true);
    expect(service.publishDue).toHaveBeenCalledTimes(2);
  });

  it('um erro na rodada não derruba a API e a limpeza roda mesmo assim', async () => {
    const service = fakeService();
    service.publishDue.mockRejectedValueOnce(new Error('banco fora do ar'));

    await expect(createScheduledPublisher(service).runOnce()).resolves.toBe(true);
    expect(service.cleanupStoredMedia).toHaveBeenCalledTimes(1);
  });

  it('roda uma vez ao ligar e depois a cada intervalo', async () => {
    vi.useFakeTimers();
    try {
      const service = fakeService();
      const stop = createScheduledPublisher(service).start(1000);
      await vi.advanceTimersByTimeAsync(0);
      expect(service.publishDue).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(2000);
      expect(service.publishDue).toHaveBeenCalledTimes(3);

      stop();
      await vi.advanceTimersByTimeAsync(5000);
      expect(service.publishDue).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
