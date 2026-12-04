import { Router } from 'express';
import { healthController } from '../controllers/healthController';
import { authRoutes } from './auth.routes';

export const routes = Router();

routes.get('/health', healthController.check);
routes.use('/auth', authRoutes);
