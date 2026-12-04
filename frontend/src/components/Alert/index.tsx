import type { ReactNode } from 'react';
import * as S from './styles';

export type AlertProps = {
  variant?: S.AlertVariant;
  children: ReactNode;
  /** Atalho ao lado da mensagem (ex.: "Reconectar"). */
  action?: ReactNode;
  id?: string;
};

/** Mensagem de erro, aviso ou sucesso. Erros são anunciados na hora pelo leitor de tela. */
export function Alert({ variant = 'error', children, action, id }: AlertProps) {
  return (
    <S.Container $variant={variant} id={id} role={variant === 'error' ? 'alert' : 'status'}>
      <S.Message>{children}</S.Message>
      {action && <S.Action>{action}</S.Action>}
    </S.Container>
  );
}
