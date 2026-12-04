import express from 'express';
import { corsMiddleware } from './config/cors';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';
import { routes } from './routes';

export const app = express();

app.disable('x-powered-by');
app.use(requestLogger);
app.use(corsMiddleware);
app.use(express.json());
app.use(routes);
app.use(notFoundHandler);
app.use(errorHandler);
