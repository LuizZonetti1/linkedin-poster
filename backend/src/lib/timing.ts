/** Espera usada entre tentativas. Num objeto para os testes poderem substituí-la. */
export const timing = {
  sleep(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  },
};
