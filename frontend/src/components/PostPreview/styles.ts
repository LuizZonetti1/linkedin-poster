import styled from 'styled-components';

// Figma: Pré-visualização (3:66) e Post no feed (3:68)
export const Container = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[12]};
  width: 100%;
  min-width: 0;
`;

export const Heading = styled.h2`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  letter-spacing: ${({ theme }) => theme.letterSpacings.label};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  text-transform: uppercase;
`;

export const Card = styled.article`
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: ${({ theme }) => theme.colors.previa.fundo};
  border-radius: ${({ theme }) => theme.radii.preview};
  color: ${({ theme }) => theme.colors.previa.texto};
`;

export const Author = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[12]};
  padding: ${({ theme }) => `${theme.space[14]} ${theme.space[16]}`};
`;

export const Avatar = styled.span`
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.avatar};
  height: ${({ theme }) => theme.sizes.avatar};
  background: ${({ theme }) => theme.colors.previa.avatar};
  border-radius: ${({ theme }) => theme.radii.pill};
`;

export const AuthorText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[2]};
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

export const AuthorName = styled.p`
  font-size: ${({ theme }) => theme.fontSizes.md};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
`;

export const AuthorMeta = styled.p`
  color: ${({ theme }) => theme.colors.previa.textoSecundario};
  font-size: ${({ theme }) => theme.fontSizes.xs};
`;

export const Text = styled.p<{ $empty: boolean }>`
  padding: ${({ theme }) => `0 ${theme.space[16]} ${theme.space[14]}`};
  color: ${({ $empty, theme }) =>
    $empty ? theme.colors.previa.textoSecundario : theme.colors.previa.texto};
  font-size: ${({ theme }) => theme.fontSizes.md};
  line-height: ${({ theme }) => theme.lineHeights.base};
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

export const Media = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: ${({ theme }) => theme.sizes.previewMedia};
  background: ${({ theme }) => theme.colors.previa.midia};
  color: ${({ theme }) => theme.colors.previa.textoSecundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};

  img,
  video {
    width: 100%;
    max-height: ${({ theme }) => theme.sizes.previewMediaMax};
    object-fit: contain;
  }
`;

export const LinkCard = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[2]};
  padding: ${({ theme }) => `${theme.space[12]} ${theme.space[16]}`};
  background: ${({ theme }) => theme.colors.previa.midia};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  overflow-wrap: anywhere;

  span {
    color: ${({ theme }) => theme.colors.previa.textoSecundario};
    font-size: ${({ theme }) => theme.fontSizes.xs};
  }

  strong {
    font-size: ${({ theme }) => theme.fontSizes.md};
    font-weight: ${({ theme }) => theme.fontWeights.semibold};
  }
`;
