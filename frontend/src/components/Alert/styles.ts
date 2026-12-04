import styled, { css } from 'styled-components';

export type AlertVariant = 'error' | 'warning' | 'success';

// Figma: "Alerta de erro" (2:23, Login) e "Aviso de expiração" (3:172, Conta)
const variants: Record<AlertVariant, ReturnType<typeof css>> = {
  error: css`
    background: ${({ theme }) => theme.colors.erro.fundo};
    border-color: ${({ theme }) => theme.colors.erro.borda};
    color: ${({ theme }) => theme.colors.erro.texto};
  `,
  warning: css`
    background: ${({ theme }) => theme.colors.aviso.fundo};
    border-color: ${({ theme }) => theme.colors.aviso.borda};
    color: ${({ theme }) => theme.colors.aviso.texto};
  `,
  success: css`
    background: ${({ theme }) => theme.colors.sucesso.fundo};
    border-color: ${({ theme }) => theme.colors.sucesso.fundo};
    color: ${({ theme }) => theme.colors.sucesso.texto};
  `,
};

export const Container = styled.div<{ $variant: AlertVariant }>`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => `${theme.space[8]} ${theme.space[12]}`};
  width: 100%;
  padding: ${({ theme }) => `${theme.space[10]} ${theme.space[14]}`};
  border: ${({ theme }) => theme.borderWidths.thin} solid;
  border-radius: ${({ theme }) => theme.radii.md};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  line-height: ${({ theme }) => theme.lineHeights.base};

  ${({ $variant }) => variants[$variant]}
`;

export const Message = styled.div`
  flex: 1 1 240px;
  min-width: 0;
  overflow-wrap: anywhere;
`;

export const Action = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: ${({ theme }) => theme.space[12]};

  a,
  button {
    padding: 0;
    background: none;
    border: 0;
    color: inherit;
    font-size: inherit;
    font-weight: ${({ theme }) => theme.fontWeights.semibold};
    text-decoration: underline;
    text-underline-offset: 2px;
  }
`;
