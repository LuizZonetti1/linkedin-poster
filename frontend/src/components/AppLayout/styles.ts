import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { visuallyHidden } from '../../styles/global';

export const Page = styled.div`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
`;

export const SkipLink = styled.a`
  ${visuallyHidden}

  &:focus {
    position: fixed;
    top: ${({ theme }) => theme.space[8]};
    left: ${({ theme }) => theme.space[8]};
    z-index: 10;
    width: auto;
    height: auto;
    margin: 0;
    padding: ${({ theme }) => `${theme.space[10]} ${theme.space[16]}`};
    clip: auto;
    background: ${({ theme }) => theme.colors.destaque.base};
    border-radius: ${({ theme }) => theme.radii.md};
    color: ${({ theme }) => theme.colors.destaque.sobre};
    font-weight: ${({ theme }) => theme.fontWeights.semibold};
  }
`;

// Figma: Cabeçalho (3:14 no desktop, 3:195 no celular)
export const Header = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => theme.space[16]};
  padding: ${({ theme }) => `${theme.space[16]} ${theme.space[32]}`};
  border-bottom: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.sutil};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => `${theme.space[16]} ${theme.space[20]}`};
  }
`;

export const LogoLink = styled(Link)`
  border-radius: ${({ theme }) => theme.radii.sm};
  text-decoration: none;
`;

export const DesktopNav = styled.nav`
  ul {
    display: flex;
    gap: ${({ theme }) => theme.space[4]};
    padding: 0;
    list-style: none;
  }

  ${({ theme }) => theme.media.mobile} {
    display: none;
  }
`;

export const MobileStatus = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.xs};
  text-align: right;

  ${({ theme }) => theme.media.desktop} {
    display: none;
  }
`;

export const Banner = styled.div`
  width: 100%;
  max-width: calc(${({ theme }) => theme.sizes.contentWidth} + 2 * ${({ theme }) => theme.space[32]});
  margin: 0 auto;
  padding: ${({ theme }) => `${theme.space[16]} ${theme.space[32]} 0`};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => `${theme.space[16]} ${theme.space[20]} 0`};
  }
`;

export const Main = styled.main`
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;

  &:focus {
    outline: none;
  }
`;

// Figma: Abas (3:239), só no celular
export const MobileTabs = styled.nav`
  position: sticky;
  bottom: 0;
  z-index: 5;
  padding-bottom: env(safe-area-inset-bottom);
  background: ${({ theme }) => theme.colors.fundo.campo};
  border-top: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.sutil};

  ul {
    display: flex;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    flex: 1 0 0;
    min-width: 0;
  }

  ${({ theme }) => theme.media.desktop} {
    display: none;
  }
`;
