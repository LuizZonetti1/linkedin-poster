import { Router } from 'express';
import { authController } from '../controllers/authController';
import { ensureAuthenticated } from '../middleware/ensureAuthenticated';
import { validate } from '../middleware/validate';
import { changePasswordSchema, loginSchema } from '../schemes/authSchemes';

export const authRoutes = Router();

// Não existe rota de cadastro: o único usuário vem do seed (RN01).
authRoutes.post('/login', validate({ body: loginSchema }), authController.login);
authRoutes.get('/me', ensureAuthenticated, authController.me);
authRoutes.patch(
  '/password',
  ensureAuthenticated,
  validate({ body: changePasswordSchema }),
  authController.changePassword,
);
