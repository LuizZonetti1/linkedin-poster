import { api } from '../lib/api';
import type { LinkedInStatus } from '../types/linkedin';

export const linkedinService = {
  /** RF04/RF06 */
  async getStatus() {
    const { data } = await api.get<LinkedInStatus>('/linkedin/status');
    return data;
  },

  /** RF05: URL da tela de autorização do LinkedIn, já com o `state` assinado. */
  async getAuthorizationUrl() {
    const { data } = await api.get<{ url: string }>('/linkedin/auth-url');
    return data.url;
  },
};
