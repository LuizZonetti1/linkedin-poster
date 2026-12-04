import { LoaderCircle } from 'lucide-react';
import styled from 'styled-components';
import { spin } from '../../styles/animations';

export const Container = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: ${({ theme }) => theme.space[10]};
  padding: ${({ theme }) => theme.space[24]};
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.md};
`;

export const Spinner = styled(LoaderCircle)`
  width: ${({ theme }) => theme.sizes.icon};
  height: ${({ theme }) => theme.sizes.icon};
  color: ${({ theme }) => theme.colors.destaque.base};
  animation: ${spin} 0.8s linear infinite;
`;
