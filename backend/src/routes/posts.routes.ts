import { Router } from 'express';
import { postsController } from '../controllers/postsController';
import { ensureAuthenticated } from '../middleware/ensureAuthenticated';
import { uploadMediaFiles } from '../middleware/upload';
import { validate } from '../middleware/validate';
import { createPostSchema, postIdParamsSchema, reschedulePostSchema } from '../schemes/postSchemes';

export const postsRoutes = Router();

// Autentica antes do upload: sem token, o arquivo nem é lido.
postsRoutes.use(ensureAuthenticated);

postsRoutes.post(
  '/',
  uploadMediaFiles,
  validate({ body: createPostSchema }),
  postsController.create,
);
postsRoutes.get('/', postsController.list);
postsRoutes.post(
  '/:id/retry',
  validate({ params: postIdParamsSchema }),
  uploadMediaFiles,
  postsController.retry,
);
postsRoutes.patch(
  '/:id/schedule',
  validate({ params: postIdParamsSchema, body: reschedulePostSchema }),
  postsController.reschedule,
);
postsRoutes.delete('/:id', validate({ params: postIdParamsSchema }), postsController.cancel);
