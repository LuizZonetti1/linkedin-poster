import * as S from './styles';

/** Estado de carregamento de uma área da tela. */
export function Loader({ label = 'Carregando…' }: { label?: string }) {
  return (
    <S.Container role="status">
      <S.Spinner aria-hidden="true" />
      <span>{label}</span>
    </S.Container>
  );
}
