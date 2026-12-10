import type { Request, Response } from 'express';
import type { CreatePostInput, ReschedulePostInput } from '../schemes/postSchemes';
import { postsService } from '../services/postsService';

/** Arquivos lidos pelo uploadMediaFiles, na ordem em que vieram no formulário. */
function uploadedFiles(req: Request) {
  return (req.files ?? []) as Express.Multer.File[];
}

export const postsController = {
  /**
   * 201 com o post; `status` diz se foi PUBLISHED ou FAILED (e o motivo em `error`),
   * ou SCHEDULED quando veio `scheduledAt` (RF19).
   */
  async create(req: Request, res: Response) {
    const post = await postsService.create(
      req.user.id,
      req.body as CreatePostInput,
      uploadedFiles(req),
    );
    res.status(201).json({ post });
  },

  async list(req: Request, res: Response) {
    const posts = await postsService.list(req.user.id);
    res.json({ posts });
  },

  async retry(req: Request, res: Response) {
    const post = await postsService.retry(req.user.id, String(req.params.id), uploadedFiles(req));
    res.json({ post });
  },

  /** RF20: novo horário de um post agendado. */
  async reschedule(req: Request, res: Response) {
    const { scheduledAt } = req.body as ReschedulePostInput;
    const post = await postsService.reschedule(req.user.id, String(req.params.id), scheduledAt);
    res.json({ post });
  },

  /** RF21: cancela um post agendado. */
  async cancel(req: Request, res: Response) {
    await postsService.cancel(req.user.id, String(req.params.id));
    res.status(204).end();
  },
};
