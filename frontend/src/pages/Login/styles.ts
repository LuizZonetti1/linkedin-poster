import styled from 'styled-components';

// Figma: Login (2:2)
export const Container = styled.main`
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: ${({ theme }) => `${theme.space[40]} ${theme.space[20]}`};
`;

export const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[28]};
  width: 100%;
  max-width: ${({ theme }) => theme.sizes.loginWidth};
`;

export const Heading = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[8]};
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

export const Title = styled.h1`
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSizes['4xl']};
  font-weight: ${({ theme }) => theme.fontWeights.bold};

  ${({ theme }) => theme.media.mobile} {
    font-size: ${({ theme }) => theme.fontSizes['3xl']};
  }
`;

export const Subtitle = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.base};
`;

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space[18]};
  padding: ${({ theme }) => theme.space[24]};
  background: ${({ theme }) => theme.colors.fundo.superficie};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.xl};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => theme.space[20]};
  }
`;
