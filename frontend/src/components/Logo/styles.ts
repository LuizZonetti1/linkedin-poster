import styled from 'styled-components';

// Figma: Logo (1:30)
export const Container = styled.span`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[10]};
  flex-shrink: 0;

  svg {
    width: ${({ theme }) => theme.sizes.logo};
    height: ${({ theme }) => theme.sizes.logo};
    color: ${({ theme }) => theme.colors.destaque.base};
    fill: none;
    stroke: currentColor;
    stroke-width: 2.56667;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

export const Name = styled.span`
  color: ${({ theme }) => theme.colors.texto.principal};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSizes['2xl']};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  white-space: nowrap;
`;
