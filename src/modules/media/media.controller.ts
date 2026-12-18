import type { Request, Response } from 'express';
import { sendSuccess } from '../../utils/response';
import type { ListMediaQuery, UpdateMediaInput } from './media.schema';
import { mediaService } from './media.service';

export const mediaController = {
  async list(req: Request, res: Response) {
    const { items, meta } = await mediaService.list(req.query as unknown as ListMediaQuery);
    sendSuccess(res, items, 200, meta);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const updated = await mediaService.update(id, req.body as UpdateMediaInput);
    sendSuccess(res, updated);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await mediaService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};
