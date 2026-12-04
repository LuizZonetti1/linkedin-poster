import axios from 'axios';
import type { ApiError, ApiErrorBody } from '../types/api';

const NETWORK_MESSAGE =
  'Não foi possível falar com o servidor. Verifique sua internet e tente de novo.';
const UNKNOWN_MESSAGE = 'Algo deu errado. Tente de novo em instantes.';

function isApiErrorBody(data: unknown): data is ApiErrorBody {
  if (typeof data !== 'object' || data === null || !('error' in data)) return false;
  const { error } = data as { error: unknown };
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { message?: unknown }).message === 'string' &&
    typeof (error as { code?: unknown }).code === 'string'
  );
}

/**
 * Traduz qualquer erro de uma chamada à API para o que a tela mostra (RNF11).
 * A API já manda as mensagens em português; aqui só cobrimos falha de rede e
 * respostas fora do formato `{ error: { code, message, fields? } }`.
 */
export function toApiError(error: unknown): ApiError {
  if (!axios.isAxiosError(error)) {
    return { status: null, code: 'UNKNOWN', message: UNKNOWN_MESSAGE, fields: {} };
  }
  if (!error.response) {
    return { status: null, code: 'NETWORK_ERROR', message: NETWORK_MESSAGE, fields: {} };
  }
  const { status, data } = error.response;
  if (isApiErrorBody(data)) {
    return {
      status,
      code: data.error.code,
      message: data.error.message,
      fields: data.error.fields ?? {},
    };
  }
  return { status, code: 'UNKNOWN', message: UNKNOWN_MESSAGE, fields: {} };
}
