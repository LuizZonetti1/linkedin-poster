import styled, { css } from 'styled-components';

// Figma: Item do histórico (3:78); com falha, a borda fica em erro/borda (3:117)
export const Container = styled.li<{ $failed: boolean }>`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[16]};
  min-height: ${({ theme }) => theme.sizes.listItem};
  padding: ${({ theme }) => `${theme.space[18]} ${theme.space[20]}`};
  background: ${({ theme }) => theme.colors.fundo.superficie};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ $failed, theme }) => ($failed ? theme.colors.erro.borda : theme.colors.borda.padrao)};
  border-radius: ${({ theme }) => theme.radii.lg};

  ${({ theme }) => theme.media.mobile} {
    gap: ${({ theme }) => theme.space[14]};
    padding: ${({ theme }) => theme.space[16]};
  }
`;

/** Linha do Figma: texto à esquerda, status e ações à direita. */
export const Main = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[16]};

  ${({ theme }) => theme.media.mobile} {
    flex-direction: column;
    align-items: stretch;
    gap: ${({ theme }) => theme.space[14]};
  }
`;

export const Info = styled.div`
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[6]};
  min-width: 0;
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

export const Meta = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;

/** Trecho do texto (RF16): até duas linhas. */
export const Excerpt = styled.p`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.base};
  line-height: ${({ theme }) => theme.lineHeights.base};
  overflow-wrap: anywhere;
`;

export const Reason = styled.p`
  color: ${({ theme }) => theme.colors.erro.texto};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: ${({ theme }) => theme.lineHeights.base};
`;

export const Notice = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: ${({ theme }) => theme.lineHeights.base};
`;

export const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.space[12]};
  flex-shrink: 0;

  ${({ theme }) => theme.media.mobile} {
    justify-content: space-between;
  }
`;

export const FileInput = styled.input`
  display: none;
`;

// UC09: alterar horário e confirmar o cancelamento. Figma: Item do histórico — agendado (14:175).
const panel = css`
  display: flex;
  gap: ${({ theme }) => theme.space[12]};
  padding-top: ${({ theme }) => theme.space[16]};
  border-top: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.sutil};
`;

export const ScheduleForm = styled.form`
  ${panel}
  flex-direction: column;
`;

export const ConfirmPanel = styled.div`
  ${panel}
  flex-wrap: wrap;
  align-items: center;
  column-gap: ${({ theme }) => theme.space[16]};
`;

export const ScheduleField = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.sizes.scheduleField};

  /* Ícone e calendário nativos do datetime-local no tema escuro */
  input {
    color-scheme: dark;
  }
`;

export const Question = styled.p`
  flex: 1 1 auto;
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.md};
  line-height: ${({ theme }) => theme.lineHeights.base};
`;

export const PanelActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space[8]};
`;
