/**
 * Rotas do front. `account` precisa bater com o caminho para onde a API manda o
 * navegador depois do OAuth (`FRONTEND_LINKEDIN_PATH` no linkedinService).
 */
export const paths = {
  login: '/login',
  editor: '/',
  history: '/historico',
  account: '/conta',
} as const;
