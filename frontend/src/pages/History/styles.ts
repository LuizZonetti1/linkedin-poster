import styled from 'styled-components';
import { pageContainer, pageTitle, surfaceCard } from '../../styles/mixins';

// Figma: Histórico (3:87)
export const Container = styled.div`
  ${pageContainer}
  gap: ${({ theme }) => theme.space[20]};
`;

export const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => `${theme.space[8]} ${theme.space[16]}`};
`;

export const Title = styled.h1`
  ${pageTitle}
`;

export const Subtitle = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.md};
`;

export const List = styled.ul`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[12]};
  padding: 0;
  list-style: none;
`;

/** UC05 A1: nenhum post ainda. */
export const Empty = styled.div`
  ${surfaceCard}
  align-items: flex-start;
  gap: ${({ theme }) => theme.space[16]};
  padding: ${({ theme }) => theme.space[24]};

  p {
    color: ${({ theme }) => theme.colors.texto.secundario};
    font-size: ${({ theme }) => theme.fontSizes.base};
  }
`;

/** UC05 A3: agendados à parte, no topo. Figma: seções Agendados (15:220) e Enviados (15:247). */
export const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[12]};
`;

/** Mesmo rótulo de "Como vai aparecer" na prévia do Editor. */
export const SectionTitle = styled.h2`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  letter-spacing: ${({ theme }) => theme.letterSpacings.label};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  text-transform: uppercase;
`;
