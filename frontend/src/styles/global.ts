import { createGlobalStyle, css } from 'styled-components';

/** Esconde da tela, mas mantém para leitores de tela. */
export const visuallyHidden = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

export const GlobalStyle = createGlobalStyle`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  * {
    margin: 0;
  }

  html {
    color-scheme: dark;
    -webkit-text-size-adjust: 100%;
  }

  body {
    min-height: 100vh;
    min-height: 100dvh;
    background: ${({ theme }) => theme.colors.fundo.base};
    color: ${({ theme }) => theme.colors.texto.principal};
    font-family: ${({ theme }) => theme.fonts.body};
    font-size: ${({ theme }) => theme.fontSizes.base};
    line-height: ${({ theme }) => theme.lineHeights.base};
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  #root {
    min-height: 100vh;
    min-height: 100dvh;
    display: flex;
    flex-direction: column;
  }

  button,
  input,
  textarea,
  select {
    font: inherit;
    color: inherit;
  }

  button {
    cursor: pointer;
  }

  img,
  svg,
  video {
    display: block;
    max-width: 100%;
  }

  a {
    color: inherit;
  }

  /* RNF12: foco sempre visível na navegação por teclado */
  :focus-visible {
    outline: ${({ theme }) => theme.borderWidths.focus} solid
      ${({ theme }) => theme.colors.destaque.base};
    outline-offset: 2px;
  }

  /* Texto só para leitores de tela */
  .sr-only {
    ${visuallyHidden}
  }

  ::selection {
    background: ${({ theme }) => theme.colors.destaque.base};
    color: ${({ theme }) => theme.colors.destaque.sobre};
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
`;
