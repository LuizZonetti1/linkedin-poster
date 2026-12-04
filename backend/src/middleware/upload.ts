import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../types/AppError';

// RN04: JPG, PNG, GIF e MP4, até 50 MB
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'] as const;

const UNSUPPORTED_MESSAGE =
  'Formato não aceito. Envie uma imagem JPG, PNG ou GIF, ou um vídeo MP4.';

// Mídia não é guardada: fica em memória, vai ao LinkedIn e é descartada.
const multerSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1, fields: 10 },
  fileFilter(_req, file, callback) {
    if ((ACCEPTED_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(
      new AppError('UNSUPPORTED_FILE_TYPE', UNSUPPORTED_MESSAGE, 415, {
        file: UNSUPPORTED_MESSAGE,
      }),
    );
  },
}).single('file');

/** Lê um único arquivo no campo `file` e traduz os erros do multer para AppError. */
export function uploadSingleFile(req: Request, res: Response, next: NextFunction) {
  multerSingleFile(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        const message = 'O arquivo passa de 50 MB. Escolha um arquivo menor.';
        next(new AppError('FILE_TOO_LARGE', message, 413, { file: message }));
        return;
      }
      if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
        // RN03: no máximo um anexo
        const message = 'Envie no máximo um arquivo por post.';
        next(new AppError('VALIDATION_ERROR', message, 400, { file: message }));
        return;
      }
      next(new AppError('VALIDATION_ERROR', 'Não foi possível ler os dados enviados.', 400));
      return;
    }
    next(error);
  });
}
