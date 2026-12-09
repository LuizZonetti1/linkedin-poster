import type { Request, Response } from 'express';
import type { CreatePostInput } from '../schemes/postSchemes';
import { postsService } from '../services/postsService';

/** Arquivos lidos pelo uploadMediaFiles, na ordem em que vieram no formulário. */
function uploadedFiles(req: Request) {
  return (req.files ?? []) as Express.Multer.File[];
}

export const postsController = {
  /** 201 com o post; `status` diz se foi PUBLISHED ou FAILED (e o motivo em `error`). */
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
};
