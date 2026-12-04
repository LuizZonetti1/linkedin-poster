import { api } from '../lib/api';
import type { ChangePasswordInput, LoginResponse } from '../types/auth';

export const authService = {
  /** UC01 */
  async login(email: string, password: string) {
    const { data } = await api.post<LoginResponse>('/auth/login', { email, password });
    return data;
  },

  /** UC02 (RN12 é validada também na API). */
  async changePassword(input: ChangePasswordInput) {
    await api.patch('/auth/password', input);
  },
};
