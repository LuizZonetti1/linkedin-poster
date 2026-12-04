import { Router } from 'express';
import { healthController } from '../controllers/healthController';
import { authRoutes } from './auth.routes';
import { linkedinRoutes } from './linkedin.routes';
import { postsRoutes } from './posts.routes';

export const routes = Router();

routes.get('/health', healthController.check);
routes.use('/auth', authRoutes);
routes.use('/linkedin', linkedinRoutes);
routes.use('/posts', postsRoutes);
