import axios from 'axios';
import { storedSession } from './session';

/**
 * Instância única do Axios. Toda chamada HTTP passa por aqui (via `services/`):
 * o interceptor de request injeta o JWT e o de response trata o 401.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

api.interceptors.request.use((config) => {
  const token = storedSession.readToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

type UnauthorizedListener = () => void;

let unauthorizedListener: UnauthorizedListener | null = null;

/** O AuthContext se registra aqui para encerrar a sessão quando a API responder 401. */
export function setUnauthorizedListener(listener: UnauthorizedListener | null) {
  unauthorizedListener = listener;
}

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // No login, 401 é "e-mail ou senha incorretos": a tela mostra a mensagem.
    const isLoginRequest = axios.isAxiosError(error) && error.config?.url === '/auth/login';
    if (axios.isAxiosError(error) && error.response?.status === 401 && !isLoginRequest) {
      unauthorizedListener?.();
    }
    return Promise.reject(error);
  },
);
