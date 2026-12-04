import { css } from 'styled-components';

/** Área de conteúdo das telas logadas: 960 px centralizados (Figma: px 160 em 1280). */
export const pageContainer = css`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[24]};
  width: 100%;
  max-width: calc(${({ theme }) => theme.sizes.contentWidth} + 2 * ${({ theme }) => theme.space[32]});
  margin: 0 auto;
  padding: ${({ theme }) => `${theme.space[40]} ${theme.space[32]}`};

  ${({ theme }) => theme.media.mobile} {
    gap: ${({ theme }) => theme.space[16]};
    padding: ${({ theme }) => theme.space[20]};
  }
`;

/** Título das telas: Space Grotesk 32 (24 no celular). */
export const pageTitle = css`
  color: ${({ theme }) => theme.colors.texto.principal};
  font-family: ${({ theme }) => theme.fonts.heading};
  font-size: ${({ theme }) => theme.fontSizes['4xl']};
  font-weight: ${({ theme }) => theme.fontWeights.bold};
  line-height: ${({ theme }) => theme.lineHeights.tight};

  ${({ theme }) => theme.media.mobile} {
    font-size: ${({ theme }) => theme.fontSizes['3xl']};
  }
`;

/** Cartão de superfície (Figma: fundo/superficie, borda/padrao, raio 16). */
export const surfaceCard = css`
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.fundo.superficie};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.xl};
`;
