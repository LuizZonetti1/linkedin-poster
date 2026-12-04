import type { ComponentPropsWithRef } from 'react';
import * as S from './styles';

type CommonProps = {
  variant?: S.ButtonVariant;
  /** `lg` (52 px) é o botão Publicar no celular. */
  size?: S.ButtonSize;
  fullWidth?: boolean;
};

export type ButtonProps = ComponentPropsWithRef<'button'> &
  CommonProps & {
    /** Mostra o carregamento e bloqueia novos cliques (RNF09). */
    loading?: boolean;
  };

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  loading = false,
  disabled,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <S.Container
      {...rest}
      type={type}
      $variant={variant}
      $size={size}
      $fullWidth={fullWidth}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading && <S.Spinner aria-hidden="true" />}
      {children}
    </S.Container>
  );
}

export type ButtonLinkProps = ComponentPropsWithRef<'a'> & CommonProps;

/** Link com a aparência de botão, para ações que navegam (ex.: "Abrir no LinkedIn"). */
export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  fullWidth = false,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <S.LinkContainer {...rest} $variant={variant} $size={size} $fullWidth={fullWidth}>
      {children}
    </S.LinkContainer>
  );
}
