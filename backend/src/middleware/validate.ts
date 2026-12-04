import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../types/AppError';

type Schemas = {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
};

const PARTS = ['params', 'query', 'body'] as const;

/**
 * Valida params, query e body com zod. Em caso de erro responde 400 VALIDATION_ERROR
 * com a primeira mensagem e um mapa `fields` (campo → mensagem) para a tela destacar.
 * Em caso de sucesso, substitui os valores pelos já convertidos pelo schema.
 */
export function validate(schemas: Schemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const fields: Record<string, string> = {};
    const parsed: Partial<Record<(typeof PARTS)[number], unknown>> = {};

    for (const part of PARTS) {
      const schema = schemas[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        parsed[part] = result.data;
        continue;
      }
      for (const issue of result.error.issues) {
        const field = issue.path.join('.') || part;
        fields[field] ??= issue.message;
      }
    }

    const messages = Object.values(fields);
    if (messages.length > 0) {
      next(new AppError('VALIDATION_ERROR', messages[0] ?? 'Dados inválidos.', 400, fields));
      return;
    }

    if (parsed.params !== undefined) req.params = parsed.params as Request['params'];
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.query !== undefined) {
      // No Express 5, req.query é só leitura; redefinimos a propriedade.
      Object.defineProperty(req, 'query', {
        value: parsed.query,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
    next();
  };
}
