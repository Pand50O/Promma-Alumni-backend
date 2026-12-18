import type { Request, Response } from 'express';
import type { TagScope } from '../../../generated/prisma/enums';
import { sendSuccess } from '../../utils/response';
import type { CreateTagInput, UpdateTagInput } from './tags.schema';
import { tagsService } from './tags.service';

export const tagsController = {
  async list(req: Request, res: Response) {
    const scope = req.query.scope as TagScope | undefined;
    const tags = await tagsService.list(scope);
    sendSuccess(res, tags);
  },

  async create(req: Request, res: Response) {
    const tag = await tagsService.create(req.body as CreateTagInput);
    sendSuccess(res, tag, 201);
  },

  async update(req: Request, res: Response) {
    const id = Number(req.params.id);
    const tag = await tagsService.update(id, req.body as UpdateTagInput);
    sendSuccess(res, tag);
  },

  async remove(req: Request, res: Response) {
    const id = Number(req.params.id);
    await tagsService.remove(id);
    sendSuccess(res, { deleted: true });
  },
};
