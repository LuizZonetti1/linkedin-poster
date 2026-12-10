export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'
  | 'UNAUTHORIZED'
  | 'SESSION_EXPIRED'
  | 'INVALID_CREDENTIALS'
  | 'INVALID_CURRENT_PASSWORD'
  | 'LINKEDIN_NOT_CONNECTED'
  | 'LINKEDIN_TOKEN_EXPIRED'
  | 'LINKEDIN_ERROR'
  | 'POST_NOT_FOUND'
  | 'POST_IN_PROGRESS'
  | 'POST_NOT_RETRYABLE'
  | 'POST_NOT_SCHEDULED'
  | 'SCHEDULE_IN_PAST'
  | 'SCHEDULE_AFTER_EXPIRY'
  | 'STORAGE_UNAVAILABLE'
  | 'MEDIA_REQUIRED'
  | 'MEDIA_TYPE_MISMATCH'
  | 'MEDIA_COUNT_MISMATCH'
  | 'FILE_TOO_LARGE'
  | 'FILES_TOO_LARGE'
  | 'UNSUPPORTED_FILE_TYPE';

/**
 * Erro esperado da regra de negócio. O errorHandler responde
 * `{ error: { code, message, fields? } }` com o status informado.
 * A mensagem vai para a tela: em português e dizendo o que fazer (RNF11).
 */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly fields?: Record<string, string>;

  constructor(code: ErrorCode, message: string, statusCode = 400, fields?: Record<string, string>) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    this.fields = fields;
  }
}
