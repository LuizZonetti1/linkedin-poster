import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError } from '../types/AppError';

// RN04: JPG, PNG, GIF e MP4, até 50 MB cada arquivo
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const ACCEPTED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'video/mp4'] as const;
// RN03: até 20 imagens, o limite do LinkedIn para um post
export const MAX_FILES_PER_POST = 20;
// RN04: os arquivos de um post somam até 100 MB, porque ficam todos em memória
export const MAX_TOTAL_SIZE_BYTES = 100 * 1024 * 1024;
// Folga para o texto, o link e as fronteiras do multipart
const FORM_OVERHEAD_BYTES = 1024 * 1024;

const UNSUPPORTED_MESSAGE = 'Formato não aceito. Envie imagens JPG, PNG ou GIF, ou um vídeo MP4.';
const TOO_MANY_MESSAGE = `Envie no máximo ${MAX_FILES_PER_POST} imagens por post.`;
const TOTAL_TOO_LARGE_MESSAGE =
  'Os arquivos passam de 100 MB no total. Escolha menos imagens ou imagens menores.';

// Mídia não é guardada: fica em memória, vai ao LinkedIn e é descartada.
const multerMediaFiles = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: MAX_FILES_PER_POST, fields: 10 },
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
}).array('file', MAX_FILES_PER_POST);

function totalTooLarge() {
  return new AppError('FILES_TOO_LARGE', TOTAL_TOO_LARGE_MESSAGE, 413, {
    file: TOTAL_TOO_LARGE_MESSAGE,
  });
}

function translateMulterError(error: multer.MulterError) {
  if (error.code === 'LIMIT_FILE_SIZE') {
    const message = 'Cada arquivo pode ter até 50 MB. Escolha um arquivo menor.';
    return new AppError('FILE_TOO_LARGE', message, 413, { file: message });
  }
  if (error.code === 'LIMIT_UNEXPECTED_FILE' || error.code === 'LIMIT_FILE_COUNT') {
    // RN03: até 20 imagens, sempre no campo `file`
    return new AppError('VALIDATION_ERROR', TOO_MANY_MESSAGE, 400, { file: TOO_MANY_MESSAGE });
  }
  return new AppError('VALIDATION_ERROR', 'Não foi possível ler os dados enviados.', 400);
}

/**
 * Lê os arquivos do campo `file` (repetido, um por arquivo) e traduz os erros do
 * multer para AppError. Recusa pelo Content-Length antes de ler, para um envio
 * grande demais não ocupar a memória; sem o header, confere a soma depois.
 */
export function uploadMediaFiles(req: Request, res: Response, next: NextFunction) {
  const declaredLength = Number(req.headers['content-length']);
  if (declaredLength > MAX_TOTAL_SIZE_BYTES + FORM_OVERHEAD_BYTES) {
    // Lê e descarta o corpo (sem guardar) e só então responde: respondendo no meio
    // do envio, o navegador vê a conexão cortada em vez da mensagem.
    req.once('end', () => next(totalTooLarge()));
    req.resume();
    return;
  }

  multerMediaFiles(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      next(translateMulterError(error));
      return;
    }
    if (error) {
      next(error);
      return;
    }
    const files = (req.files ?? []) as Express.Multer.File[];
    if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_SIZE_BYTES) {
      next(totalTooLarge());
      return;
    }
    next();
  });
}
