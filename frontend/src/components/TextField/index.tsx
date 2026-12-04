import { type ComponentPropsWithRef, useId } from 'react';
import * as S from './styles';

export type TextFieldProps = ComponentPropsWithRef<'input'> & {
  label: string;
  /** Mensagem de erro do campo; marca o campo como inválido. */
  error?: string;
  /** Orientação abaixo do campo (ex.: regra da senha). */
  hint?: string;
};

/** Campo com rótulo sempre visível e erro ligado ao input por aria (RNF12). */
export function TextField({ label, error, hint, id, ...rest }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint ? `${inputId}-dica` : undefined;
  const errorId = error ? `${inputId}-erro` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <S.Container>
      <S.Label htmlFor={inputId}>{label}</S.Label>
      <S.Input
        {...rest}
        id={inputId}
        $hasError={Boolean(error)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
      {hint && <S.Hint id={hintId}>{hint}</S.Hint>}
      {error && <S.ErrorMessage id={errorId}>{error}</S.ErrorMessage>}
    </S.Container>
  );
}
