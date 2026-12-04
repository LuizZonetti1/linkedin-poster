import * as S from './styles';

/** Ícone "enviar" do Figma (icone/enviar) + nome. A cor vem do tema via currentColor. */
export function Logo() {
  return (
    <S.Container>
      <svg viewBox="0 0 28 28" aria-hidden="true" focusable="false">
        <path d="M25.6667 2.33333L17.5 25.6667L12.8333 15.1667L2.33333 10.5L25.6667 2.33333Z" />
        <path d="M25.6667 2.33333L12.8333 15.1667" />
      </svg>
      <S.Name>LinkPost</S.Name>
    </S.Container>
  );
}
