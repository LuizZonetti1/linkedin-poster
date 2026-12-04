/** Corpo de erro de toda resposta não-2xx da API. */
export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  };
};

/** Erro da API já traduzido para a tela. */
export type ApiError = {
  status: number | null;
  code: string;
  message: string;
  fields: Record<string, string>;
};
