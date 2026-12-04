import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app';
import { logger } from '../../src/lib/logger';

describe('log de requisições (RNF07, RNF19)', () => {
  it('registra método, caminho, status e duração', async () => {
    const info = vi.spyOn(logger, 'info');

    await request(app).get('/health');

    expect(info).toHaveBeenCalledWith('Requisição', {
      method: 'GET',
      path: '/health',
      status: 200,
      durationMs: expect.any(Number),
    });
  });

  it('não registra a query string, que no callback traz code e state (RNF21)', async () => {
    const info = vi.spyOn(logger, 'info');

    await request(app).get('/linkedin/callback?code=codigo-secreto&state=estado-secreto');

    const logged = JSON.stringify(info.mock.calls);
    expect(logged).toContain('/linkedin/callback');
    expect(logged).not.toContain('codigo-secreto');
    expect(logged).not.toContain('estado-secreto');
  });

  it('não registra o header Authorization', async () => {
    const info = vi.spyOn(logger, 'info');

    await request(app).get('/posts').set('Authorization', 'Bearer token-que-nao-pode-vazar');

    expect(info).toHaveBeenCalledWith('Requisição', expect.objectContaining({ status: 401 }));
    expect(JSON.stringify(info.mock.calls)).not.toContain('token-que-nao-pode-vazar');
  });
});
