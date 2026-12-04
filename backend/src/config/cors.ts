import cors from 'cors';
import { env } from './env';

// RNF04: o navegador só pode chamar a API a partir do front
export const corsMiddleware = cors({
  origin: env.FRONTEND_URL,
});
