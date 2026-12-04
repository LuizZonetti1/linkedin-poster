import express from 'express';
import { corsMiddleware } from './config/cors';
import { routes } from './routes';

export const app = express();

app.disable('x-powered-by');
app.use(corsMiddleware);
app.use(express.json());
app.use(routes);
