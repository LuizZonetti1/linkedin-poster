import type { Request, Response } from 'express';
import type { ChangePasswordInput, LoginInput } from '../schemes/authSchemes';
import { authService } from '../services/authService';

export const authController = {
  async login(req: Request, res: Response) {
    const result = await authService.login(req.body as LoginInput);
    res.json(result);
  },

  async me(req: Request, res: Response) {
    const user = await authService.getProfile(req.user.id);
    res.json({ user });
  },

  async changePassword(req: Request, res: Response) {
    await authService.changePassword(req.user.id, req.body as ChangePasswordInput);
    res.status(204).send();
  },
};
