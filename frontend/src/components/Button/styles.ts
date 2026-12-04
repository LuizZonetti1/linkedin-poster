import { LoaderCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import styled, { css } from 'styled-components';
import { spin } from '../../styles/animations';

export type ButtonVariant = 'primary' | 'secondary' | 'secondaryAccent';
export type ButtonSize = 'md' | 'lg';

type StyleProps = {
  $variant: ButtonVariant;
  $size: ButtonSize;
  $fullWidth: boolean;
};

// Figma: Botão/Primário (1:22) e Botão/Secundário (1:24)
const variants: Record<ButtonVariant, ReturnType<typeof css>> = {
  primary: css`
    padding: 0 ${({ theme }) => theme.space[22]};
    background: ${({ theme }) => theme.colors.destaque.base};
    border-color: ${({ theme }) => theme.colors.destaque.base};
    color: ${({ theme }) => theme.colors.destaque.sobre};
    font-size: ${({ theme }) => theme.fontSizes.base};
    font-weight: ${({ theme }) => theme.fontWeights.semibold};

    &:hover:not(:disabled) {
      filter: brightness(1.08);
    }
  `,
  secondary: css`
    padding: 0 ${({ theme }) => theme.space[18]};
    background: transparent;
    border-color: ${({ theme }) => theme.colors.borda.padrao};
    color: ${({ theme }) => theme.colors.texto.principal};
    font-size: ${({ theme }) => theme.fontSizes.md};
    font-weight: ${({ theme }) => theme.fontWeights.medium};

    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.colors.fundo.chip};
    }
  `,
  // "Reconectar LinkedIn" na tela Conta: secundário com a cor de destaque
  secondaryAccent: css`
    padding: 0 ${({ theme }) => theme.space[18]};
    background: transparent;
    border-color: ${({ theme }) => theme.colors.destaque.base};
    color: ${({ theme }) => theme.colors.destaque.base};
    font-size: ${({ theme }) => theme.fontSizes.md};
    font-weight: ${({ theme }) => theme.fontWeights.medium};

    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.colors.fundo.chip};
    }
  `,
};

const buttonStyles = css<StyleProps>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space[8]};
  flex-shrink: 0;
  width: ${({ $fullWidth }) => ($fullWidth ? '100%' : 'auto')};
  min-height: ${({ $size, theme }) =>
    $size === 'lg' ? theme.sizes.controlLarge : theme.sizes.control};
  border: ${({ theme }) => theme.borderWidths.thin} solid transparent;
  border-radius: ${({ theme }) => theme.radii.pill};
  font-family: ${({ theme }) => theme.fonts.body};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  text-align: center;
  text-decoration: none;
  white-space: nowrap;
  transition:
    background ${({ theme }) => theme.transitions.fast},
    filter ${({ theme }) => theme.transitions.fast};

  ${({ $variant }) => variants[$variant]}

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  svg {
    width: ${({ theme }) => theme.sizes.iconSmall};
    height: ${({ theme }) => theme.sizes.iconSmall};
    flex-shrink: 0;
  }
`;

export const Container = styled.button<StyleProps>`
  ${buttonStyles}
`;

export const LinkContainer = styled.a<StyleProps>`
  ${buttonStyles}
`;

export const RouterLinkContainer = styled(Link)<StyleProps>`
  ${buttonStyles}
`;

export const Spinner = styled(LoaderCircle)`
  animation: ${spin} 0.8s linear infinite;
`;
