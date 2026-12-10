import { describeError, logger } from '../lib/logger';
import { postsService } from './postsService';

/** RN16: uma rodada por minuto; o post sai em geral até 2 minutos depois do horário. */
export const PUBLISHER_INTERVAL_MS = 60_000;

/**
 * Publicador de agendados (ADR 10). Roda dentro da API, que o monitor externo
 * mantém ligada. Ligado só no server.ts: os testes importam o app e nunca o timer.
 */
type PublisherService = Pick<typeof postsService, 'publishDue' | 'cleanupStoredMedia'>;

export function createScheduledPublisher(service: PublisherService = postsService) {
  let running = false;

  /**
   * Uma rodada: publica os vencidos e depois limpa o bucket. Pula a vez se a
   * anterior ainda não terminou (um vídeo grande, por exemplo). Um erro vai para o
   * log e não derruba a API: a próxima rodada tenta de novo.
   */
  async function runOnce(now = new Date()) {
    if (running) return false;
    running = true;
    try {
      try {
        const outcomes = await service.publishDue(now);
        if (outcomes.published + outcomes.failed + outcomes.postponed > 0) {
          logger.info('Rodada do publicador de agendados', outcomes);
        }
      } catch (error) {
        logger.error('Rodada do publicador falhou', { error: describeError(error) });
      }
      // A limpeza roda mesmo se a publicação falhou: são independentes
      try {
        const removed = await service.cleanupStoredMedia(now);
        if (removed > 0) logger.info('Limpeza da mídia guardada', { files: removed });
      } catch (error) {
        logger.error('Limpeza da mídia guardada falhou', { error: describeError(error) });
      }
    } finally {
      running = false;
    }
    return true;
  }

  /** Roda uma vez ao subir (pega o que venceu durante um deploy) e depois a cada minuto. */
  function start(intervalMs = PUBLISHER_INTERVAL_MS) {
    void runOnce();
    const timer = setInterval(() => void runOnce(), intervalMs);
    return () => clearInterval(timer);
  }

  return { runOnce, start };
}
