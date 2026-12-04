import { NavLink } from 'react-router-dom';
import styled, { css } from 'styled-components';

export type MenuItemVariant = 'menu' | 'tab';

type StyleProps = { $variant: MenuItemVariant };

// Figma: Item de menu (1:35 ativo, 1:37 inativo), no cabeçalho do desktop
const menuStyles = css`
  height: ${({ theme }) => theme.sizes.control};
  padding: 0 ${({ theme }) => theme.space[16]};
  border-radius: ${({ theme }) => theme.radii.pill};
  font-size: ${({ theme }) => theme.fontSizes.md};

  &:hover {
    color: ${({ theme }) => theme.colors.texto.principal};
  }

  &[aria-current='page'] {
    background: ${({ theme }) => theme.colors.fundo.chip};
    color: ${({ theme }) => theme.colors.texto.principal};
    font-weight: ${({ theme }) => theme.fontWeights.semibold};
  }
`;

// Figma: Abas do frame "Editor — celular" (3:239)
const tabStyles = css`
  flex: 1 0 0;
  flex-direction: column;
  justify-content: center;
  gap: ${({ theme }) => theme.space[4]};
  min-width: 0;
  height: ${({ theme }) => theme.sizes.tabBar};
  font-size: ${({ theme }) => theme.fontSizes.xs};

  svg {
    width: ${({ theme }) => theme.sizes.icon};
    height: ${({ theme }) => theme.sizes.icon};
  }

  &[aria-current='page'] {
    color: ${({ theme }) => theme.colors.destaque.base};
    font-weight: ${({ theme }) => theme.fontWeights.semibold};
  }
`;

const itemStyles = css<StyleProps>`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  background: transparent;
  border: 0;
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-family: ${({ theme }) => theme.fonts.body};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  text-decoration: none;
  white-space: nowrap;
  transition:
    background ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  ${({ $variant }) => ($variant === 'tab' ? tabStyles : menuStyles)}
`;

export const LinkItem = styled(NavLink)<StyleProps>`
  ${itemStyles}
`;

export const ButtonItem = styled.button<StyleProps>`
  ${itemStyles}
`;
