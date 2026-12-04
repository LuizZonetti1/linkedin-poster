import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app';

describe('GET /health', () => {
  it('responde 200 com status ok', async () => {
    const response = await request(app).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('CORS (RNF04)', () => {
  it('libera a origem do front', async () => {
    const response = await request(app).get('/health').set('Origin', 'http://localhost:5173');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('não libera outra origem', async () => {
    const response = await request(app).get('/health').set('Origin', 'https://site-malicioso.com');

    expect(response.headers['access-control-allow-origin']).not.toBe('https://site-malicioso.com');
  });
});
