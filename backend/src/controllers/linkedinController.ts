import type { Request, Response } from 'express';
import type { LinkedInCallbackQuery } from '../schemes/linkedinSchemes';
import { linkedinService } from '../services/linkedinService';

export const linkedinController = {
  authUrl(req: Request, res: Response) {
    res.json({ url: linkedinService.getAuthorizationUrl(req.user.id) });
  },

  async status(req: Request, res: Response) {
    res.json(await linkedinService.getStatus(req.user.id));
  },

  async callback(req: Request, res: Response) {
    const redirectUrl = await linkedinService.handleCallback(req.query as LinkedInCallbackQuery);
    res.redirect(302, redirectUrl);
  },
};
