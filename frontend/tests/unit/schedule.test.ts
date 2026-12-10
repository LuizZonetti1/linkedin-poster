import { describe, expect, it } from 'vitest';
import {
  defaultScheduleValue,
  formatScheduleMoment,
  scheduleProblem,
  toBrasiliaInputValue,
  toScheduleIso,
} from '../../src/lib/schedule';

describe('horário de agendamento no fuso de Brasília (RN15)', () => {
  it('mostra no campo o horário de Brasília, não o UTC', () => {
    // 02:30 UTC de 11/12 ainda é 23:30 de 10/12 em Brasília
    expect(toBrasiliaInputValue(new Date('2026-12-11T02:30:00Z'))).toBe('2026-12-10T23:30');
  });

  it('envia o valor do campo com o fuso de Brasília', () => {
    expect(toScheduleIso('2026-12-10T20:00')).toBe('2026-12-10T20:00:00-03:00');
    expect(new Date(toScheduleIso('2026-12-10T20:00')).toISOString()).toBe(
      '2026-12-10T23:00:00.000Z',
    );
  });

  it('ida e volta dão o mesmo valor', () => {
    expect(toBrasiliaInputValue(new Date(toScheduleIso('2027-01-31T08:15')))).toBe(
      '2027-01-31T08:15',
    );
  });

  it('sugere a próxima hora cheia com pelo menos 30 minutos de folga', () => {
    // 19:40 em Brasília → 21:00 (20:00 estaria a só 20 minutos)
    expect(defaultScheduleValue(Date.parse('2026-12-10T22:40:00Z'))).toBe('2026-12-10T21:00');
    // 19:10 em Brasília → 20:00
    expect(defaultScheduleValue(Date.parse('2026-12-10T22:10:00Z'))).toBe('2026-12-10T20:00');
  });

  it('formata o momento como dd/mm/aaaa às hh:mm', () => {
    expect(formatScheduleMoment('2026-12-10T23:00:00.000Z')).toBe('10/12/2026 às 20:00');
  });
});

describe('scheduleProblem', () => {
  const now = Date.parse('2026-12-10T22:00:00Z'); // 19:00 em Brasília
  const expiresAt = '2026-12-20T15:00:00.000Z'; // 12:00 de 20/12 em Brasília

  it('aceita um horário no futuro, antes do fim da conexão', () => {
    expect(scheduleProblem('2026-12-10T19:30', expiresAt, now)).toBeNull();
  });

  it('pede a data e a hora quando o campo está vazio ou incompleto', () => {
    expect(scheduleProblem('', expiresAt, now)).toBe('Escolha a data e a hora.');
    expect(scheduleProblem('2026-12-10', expiresAt, now)).toBe('Escolha a data e a hora.');
  });

  it('recusa horário que já passou', () => {
    expect(scheduleProblem('2026-12-10T19:00', expiresAt, now)).toBe(
      'Escolha um horário no futuro para agendar.',
    );
  });

  it('recusa horário depois do fim da conexão e diz até quando ela vale', () => {
    expect(scheduleProblem('2026-12-20T12:00', expiresAt, now)).toBe(
      'A conexão com o LinkedIn vale até 20/12/2026 às 12:00. Escolha um horário antes disso ou reconecte a conta.',
    );
  });

  it('sem a data da conexão, só confere o futuro: a API confere o resto', () => {
    expect(scheduleProblem('2027-06-01T10:00', null, now)).toBeNull();
  });
});
