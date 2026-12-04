import styled, { css } from 'styled-components';
import { pageContainer, pageTitle, surfaceCard } from '../../styles/mixins';
import type { ConnectionStatus } from '../../types/linkedin';

// Figma: Conta (3:146)
export const Container = styled.div`
  ${pageContainer}
`;

export const Title = styled.h1`
  ${pageTitle}
`;

export const Cards = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space[24]};

  ${({ theme }) => theme.media.mobile} {
    flex-direction: column;
    align-items: stretch;
    gap: ${({ theme }) => theme.space[16]};
  }
`;

const cardStyles = css`
  ${surfaceCard}
  flex: 1 0 0;
  align-items: flex-start;
  min-width: 0;
  padding: ${({ theme }) => theme.space[24]};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => theme.space[20]};
  }
`;

export const Card = styled.section`
  ${cardStyles}
  gap: ${({ theme }) => theme.space[18]};
`;

export const CardForm = styled.form`
  ${cardStyles}
  gap: ${({ theme }) => theme.space[16]};
`;

export const CardTitle = styled.h2`
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.xl};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

// Figma: Status (3:167)
export const Status = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[12]};
`;

const dotColor = {
  CONNECTED: css`
    background: ${({ theme }) => theme.colors.destaque.base};
  `,
  EXPIRING_SOON: css`
    background: ${({ theme }) => theme.colors.aviso.texto};
  `,
  EXPIRED: css`
    background: ${({ theme }) => theme.colors.erro.texto};
  `,
  NOT_CONNECTED: css`
    background: ${({ theme }) => theme.colors.texto.secundario};
  `,
} satisfies Record<ConnectionStatus, ReturnType<typeof css>>;

export const StatusDot = styled.span<{ $status: ConnectionStatus }>`
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.statusDot};
  height: ${({ theme }) => theme.sizes.statusDot};
  border-radius: ${({ theme }) => theme.radii.pill};

  ${({ $status }) => dotColor[$status]}
`;

export const StatusText = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[2]};
  line-height: ${({ theme }) => theme.lineHeights.tight};
`;

export const StatusTitle = styled.p`
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.lg};
  font-weight: ${({ theme }) => theme.fontWeights.semibold};
`;

export const StatusDetail = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.md};
`;

export const Description = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.md};
  line-height: ${({ theme }) => theme.lineHeights.relaxed};
`;

/** No celular, Sair fica aqui (as abas têm só Escrever, Histórico e Conta). */
export const MobileSignOut = styled.div`
  ${({ theme }) => theme.media.desktop} {
    display: none;
  }
`;
