import { Router } from 'express';
import { linkedinController } from '../controllers/linkedinController';
import { ensureAuthenticated } from '../middleware/ensureAuthenticated';
import { validate } from '../middleware/validate';
import { linkedinCallbackSchema } from '../schemes/linkedinSchemes';

export const linkedinRoutes = Router();

linkedinRoutes.get('/auth-url', ensureAuthenticated, linkedinController.authUrl);
linkedinRoutes.get('/status', ensureAuthenticated, linkedinController.status);
// Pública: quem chega é o navegador vindo do LinkedIn. A proteção é o `state` (RNF05).
linkedinRoutes.get(
  '/callback',
  validate({ query: linkedinCallbackSchema }),
  linkedinController.callback,
);
