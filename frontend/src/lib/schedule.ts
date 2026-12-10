import { formatDate } from './format';

/**
 * RN15: o usuário escolhe data e hora no fuso de Brasília, seja qual for o fuso do
 * aparelho. O Brasil não tem horário de verão desde 2019, então o fuso é fixo em
 * UTC-3; se o horário de verão voltar, é aqui que muda.
 */
export const BRASILIA_OFFSET = '-03:00';
const BRASILIA_OFFSET_MS = -3 * 60 * 60 * 1000;

const MINUTE_MS = 60 * 1000;

/** Valor de um `<input type="datetime-local">` (AAAA-MM-DDTHH:MM) no horário de Brasília. */
export function toBrasiliaInputValue(date: Date) {
  return new Date(date.getTime() + BRASILIA_OFFSET_MS).toISOString().slice(0, 16);
}

/** O valor do campo, lido como horário de Brasília, no formato que a API espera. */
export function toScheduleIso(inputValue: string) {
  return `${inputValue.slice(0, 16)}:00${BRASILIA_OFFSET}`;
}

/** Sugestão inicial do campo: a próxima hora cheia que esteja a pelo menos 30 minutos. */
export function defaultScheduleValue(now = Date.now()) {
  const hour = 60 * MINUTE_MS;
  const next = Math.ceil((now + 30 * MINUTE_MS) / hour) * hour;
  return toBrasiliaInputValue(new Date(next));
}

/** "10/12/2026 às 20:00" no horário de Brasília. */
export function formatScheduleMoment(iso: string) {
  return `${formatDate(iso)} às ${toBrasiliaInputValue(new Date(iso)).slice(11, 16)}`;
}

/**
 * RN15: o que há de errado com o horário escolhido, ou null. A API confere de
 * novo; aqui é para avisar antes de enviar os arquivos.
 */
export function scheduleProblem(
  inputValue: string,
  connectionExpiresAt: string | null,
  now = Date.now(),
) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(inputValue)) return 'Escolha a data e a hora.';

  const when = new Date(toScheduleIso(inputValue)).getTime();
  if (Number.isNaN(when)) return 'Escolha a data e a hora.';
  if (when <= now) return 'Escolha um horário no futuro para agendar.';
  if (connectionExpiresAt && when >= new Date(connectionExpiresAt).getTime()) {
    return `A conexão com o LinkedIn vale até ${formatScheduleMoment(connectionExpiresAt)}. Escolha um horário antes disso ou reconecte a conta.`;
  }
  return null;
}
