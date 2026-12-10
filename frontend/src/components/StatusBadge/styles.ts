import styled, { css } from 'styled-components';
import type { PostStatus } from '../../types/post';

// Figma: Status do post (1:39), variantes Publicado, Falhou e Publicando.
// Agendado (RF19) ainda não está no Figma: usa as variáveis do chip, neutras.
const variants: Record<PostStatus, ReturnType<typeof css>> = {
  SCHEDULED: css`
    background: ${({ theme }) => theme.colors.fundo.chip};
    color: ${({ theme }) => theme.colors.texto.principal};
    box-shadow: inset 0 0 0 ${({ theme }) => theme.borderWidths.thin}
      ${({ theme }) => theme.colors.borda.padrao};
  `,
  PUBLISHED: css`
    background: ${({ theme }) => theme.colors.sucesso.fundo};
    color: ${({ theme }) => theme.colors.sucesso.texto};
  `,
  FAILED: css`
    background: ${({ theme }) => theme.colors.erro.fundo};
    color: ${({ theme }) => theme.colors.erro.texto};
  `,
  PUBLISHING: css`
    background: ${({ theme }) => theme.colors.aviso.fundo};
    color: ${({ theme }) => theme.colors.aviso.texto};
  `,
};

export const Container = styled.span<{ $status: PostStatus }>`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: ${({ theme }) => `${theme.space[6]} ${theme.space[12]}`};
  border-radius: ${({ theme }) => theme.radii.pill};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  white-space: nowrap;

  ${({ $status }) => variants[$status]}
`;
