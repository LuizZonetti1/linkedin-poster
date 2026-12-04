import { Router } from 'express';
import { postsController } from '../controllers/postsController';
import { ensureAuthenticated } from '../middleware/ensureAuthenticated';
import { uploadSingleFile } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { createPostSchema, postIdParamsSchema } from '../schemes/postSchemes';

export const postsRoutes = Router();

// Autentica antes do upload: sem token, o arquivo nem é lido.
postsRoutes.use(ensureAuthenticated);

postsRoutes.post(
  '/',
  uploadSingleFile,
  validate({ body: createPostSchema }),
  postsController.create,
);
postsRoutes.get('/', postsController.list);
postsRoutes.post(
  '/:id/retry',
  validate({ params: postIdParamsSchema }),
  uploadSingleFile,
  postsController.retry,
);
