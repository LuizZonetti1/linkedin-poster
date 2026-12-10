import { app } from './app';
import { env } from './config/env';
import { createScheduledPublisher } from './services/scheduledPublisher';

app.listen(env.PORT, () => {
  console.log(`LinkPost API rodando na porta ${env.PORT} (${env.NODE_ENV})`);
  // RF19: publica os posts agendados no horário (ADR 10)
  createScheduledPublisher().start();
});
