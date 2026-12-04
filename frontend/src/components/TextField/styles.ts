import styled from 'styled-components';

// Figma: Campo de texto (1:26)
export const Container = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[8]};
  width: 100%;
`;

export const Label = styled.label`
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.md};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

export const Input = styled.input<{ $hasError: boolean }>`
  width: 100%;
  height: ${({ theme }) => theme.sizes.input};
  padding: 0 ${({ theme }) => theme.space[14]};
  background: ${({ theme }) => theme.colors.fundo.campo};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ $hasError, theme }) => ($hasError ? theme.colors.erro.texto : theme.colors.borda.padrao)};
  border-radius: ${({ theme }) => theme.radii.md};
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.base};
  transition: border-color ${({ theme }) => theme.transitions.fast};

  &::placeholder {
    color: ${({ theme }) => theme.colors.texto.secundario};
  }

  &:focus {
    border-color: ${({ theme }) => theme.colors.destaque.base};
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
`;

export const Hint = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;

export const ErrorMessage = styled.p`
  color: ${({ theme }) => theme.colors.erro.texto};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;
