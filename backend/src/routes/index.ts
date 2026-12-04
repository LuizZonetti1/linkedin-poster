import { Router } from 'express';
import { healthController } from '../controllers/healthController';

export const routes = Router();

routes.get('/health', healthController.check);
