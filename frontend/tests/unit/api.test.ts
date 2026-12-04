import {
  type AxiosAdapter,
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, setUnauthorizedListener } from '../../src/lib/api';
import { toApiError } from '../../src/lib/apiError';
import { storedSession } from '../../src/lib/session';
import { fakeJwt, installMemoryStorage } from '../helpers/memoryStorage';

const user = { id: '7b1c7a52-3f7a-4a39-9f4f-6f0f2c1d9a10', email: 'eu@exemplo.com' };

function response(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown = {},
): AxiosResponse {
  return { data, status, statusText: String(status), headers: {}, config };
}

/** Adapter que responde com o status pedido, como o Axios faria com a API real. */
function respondWith(status: number, data: unknown = {}): AxiosAdapter {
  return async (config) => {
    const res = response(config, status, data);
    if (status >= 400) {
      throw new AxiosError('erro', AxiosError.ERR_BAD_REQUEST, config, null, res);
    }
    return res;
  };
}

describe('lib/api', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  afterEach(() => {
    setUnauthorizedListener(null);
  });

  it('usa a VITE_API_URL como base', () => {
    expect(api.defaults.baseURL).toBe('http://api.teste');
  });

  it('injeta o JWT salvo no header Authorization', async () => {
    const token = fakeJwt({ exp: Date.now() / 1000 + 60 });
    storedSession.save({ token, user });

    let sent: InternalAxiosRequestConfig | undefined;
    await api.get('/posts', {
      adapter: async (config) => {
        sent = config;
        return response(config, 200);
      },
    });

    expect(sent?.headers.get('Authorization')).toBe(`Bearer ${token}`);
  });

  it('não manda Authorization sem sessão', async () => {
    let sent: InternalAxiosRequestConfig | undefined;
    await api.get('/health', {
      adapter: async (config) => {
        sent = config;
        return response(config, 200);
      },
    });

    expect(sent?.headers.has('Authorization')).toBe(false);
  });

  it('avisa o AuthContext quando a API responde 401', async () => {
    const listener = vi.fn();
    setUnauthorizedListener(listener);

    await expect(api.get('/posts', { adapter: respondWith(401) })).rejects.toBeInstanceOf(
      AxiosError,
    );
    expect(listener).toHaveBeenCalledOnce();
  });

  it('não encerra a sessão no 401 do próprio login (senha errada)', async () => {
    const listener = vi.fn();
    setUnauthorizedListener(listener);

    await expect(api.post('/auth/login', {}, { adapter: respondWith(401) })).rejects.toBeInstanceOf(
      AxiosError,
    );
    expect(listener).not.toHaveBeenCalled();
  });

  it('não reage a outros erros', async () => {
    const listener = vi.fn();
    setUnauthorizedListener(listener);

    await expect(api.get('/posts', { adapter: respondWith(409) })).rejects.toBeInstanceOf(
      AxiosError,
    );
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('toApiError (RNF11)', () => {
  it('repassa código, mensagem e campos da API', async () => {
    const body = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Dados inválidos.',
        fields: { text: 'Escreva o texto do post.' },
      },
    };
    const error = await api.post('/posts', {}, { adapter: respondWith(400, body) }).catch((e) => e);

    expect(toApiError(error)).toEqual({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Dados inválidos.',
      fields: { text: 'Escreva o texto do post.' },
    });
  });

  it('explica a falha de rede em português', async () => {
    const error = await api
      .get('/posts', {
        adapter: async (config) => {
          throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config, {});
        },
      })
      .catch((e) => e);

    expect(toApiError(error)).toMatchObject({
      status: null,
      code: 'NETWORK_ERROR',
      message: 'Não foi possível falar com o servidor. Verifique sua internet e tente de novo.',
    });
  });

  it('cobre resposta fora do formato e erros que não são do Axios', async () => {
    const error = await api
      .get('/posts', { adapter: respondWith(502, '<html>Bad Gateway</html>') })
      .catch((e) => e);

    expect(toApiError(error)).toMatchObject({ status: 502, code: 'UNKNOWN' });
    expect(toApiError(new Error('qualquer'))).toMatchObject({ status: null, code: 'UNKNOWN' });
  });
});
