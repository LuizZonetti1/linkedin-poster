import type { Request, Response } from 'express';
import type { CreatePostInput } from '../schemes/postSchemes';
import { postsService } from '../services/postsService';

export const postsController = {
  /** 201 com o post; `status` diz se foi PUBLISHED ou FAILED (e o motivo em `error`). */
  async create(req: Request, res: Response) {
    const post = await postsService.create(req.user.id, req.body as CreatePostInput, req.file);
    res.status(201).json({ post });
  },

  async list(req: Request, res: Response) {
    const posts = await postsService.list(req.user.id);
    res.json({ posts });
  },

  async retry(req: Request, res: Response) {
    const post = await postsService.retry(req.user.id, String(req.params.id), req.file);
    res.json({ post });
  },
};
