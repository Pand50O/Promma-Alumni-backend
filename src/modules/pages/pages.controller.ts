import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import type { UpdatePageInput } from './pages.schema';
import { pagesService } from './pages.service';

export const pagesController = {
  async get(req: Request, res: Response) {
    const page = await pagesService.get(String(req.params.slug));
    sendSuccess(res, page);
  },

  async update(req: Request, res: Response) {
    const page = await pagesService.update(String(req.params.slug), req.body as UpdatePageInput);
    sendSuccess(res, page);
  },
};
